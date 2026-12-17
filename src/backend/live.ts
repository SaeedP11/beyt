// LiveKit rooms in the browser build (https://docs.livekit.io/transport/).
//
// Joining a room plays its picture and sound through the engine. The live
// transcriptions that LiveKit agents publish (`lk.transcription` text
// streams) become subtitle tracks whose lines appear as people speak, one
// track per speaker and script, so a room with an English transcriber and a
// Persian translator shows both at once like any other video.
//
// livekit-client is loaded the first time a room is joined, so pages that
// never join one don't download it.

import type {
  ConnectionError,
  DisconnectReason,
  Participant,
  RemoteTrack,
  Room,
  TextStreamReader,
  TranscriptionSegment,
} from "livekit-client";

import { t } from "../i18n";
import type { Cue, Media, SeriesSettings, Track } from "../types";
import { bus, engine } from "./engine";
import { isMostlyRtl, isRtlLang } from "./subtitles";

export interface LiveRoom {
  /** The LiveKit server, e.g. "wss://my-project.livekit.cloud". */
  url: string;
  /** An access token that lets the viewer join the room, or a function that fetches a fresh one. */
  token: string | (() => Promise<string>);
  /** Shown as the player's title. Defaults to the room's name. */
  title?: string;
}

/** Asks a server for a token to join `room` (see `liveToken` in remote.ts). */
export type LiveTokenSource = (room: string) => Promise<{ url: string; token: string }>;

/** Subtitle styles of live rooms are saved together, as one "series". */
export const LIVE_FOLDER = "live:/";
const TRANSCRIPTION_TOPIC = "lk.transcription";
/** How long a line still being spoken stays up after its last word. */
const INTERIM_HOLD = 3;

// ---------- rooms the app can open ----------

const rooms = new Map<string, LiveRoom>();
let counter = 0;

export const isLivePath = (path: string): boolean => path.startsWith(LIVE_FOLDER);

/** Makes a room openable like a file; returns the path to open it by. */
export function registerLiveRoom(room: LiveRoom): string {
  const path = `${LIVE_FOLDER}${++counter}`;
  rooms.set(path, room);
  return path;
}

let tokenSource: LiveTokenSource | null = null;

/** Set when the connected Beyt server can sign tokens, so viewers only type a room name. */
export function setLiveTokenSource(source: LiveTokenSource | null): void {
  tokenSource = source;
}
export const liveTokenSource = (): LiveTokenSource | null => tokenSource;

/** "my-project.livekit.cloud" -> "wss://my-project.livekit.cloud"; http(s) becomes ws(s). */
export function normalizeLiveUrl(url: string): string {
  const u = url.trim();
  if (/^wss?:\/\//i.test(u)) return u;
  if (/^https?:\/\//i.test(u)) return u.replace(/^http/i, "ws");
  return `wss://${u}`;
}

/** The room a LiveKit access token is for, read from its payload, or null if it isn't one. */
export function roomOfToken(token: string): string | null {
  const part = token.trim().split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes)) as { video?: { room?: unknown } };
    return typeof claims.video?.room === "string" ? claims.video.room : null;
  } catch {
    return null;
  }
}

// ---------- what the player shows ----------

export interface LiveState {
  /** idle: no room is open; connecting: joining; waiting: in the room, nobody is sending anything yet;
   *  playing: there is sound or a picture; reconnecting: the connection dropped
   *  and is coming back; ended: the room closed or the connection is gone. */
  status: "idle" | "connecting" | "waiting" | "playing" | "reconnecting" | "ended";
  /** Someone shares a camera or screen. */
  video: boolean;
  /** Who is being heard when there is no picture. */
  speaker: string | null;
  /** The browser won't play sound until the viewer clicks something. */
  audioBlocked: boolean;
  /** Why the room ended. */
  endReason: string | null;
}

const IDLE: LiveState = { status: "idle", video: false, speaker: null, audioBlocked: false, endReason: null };
let state: LiveState = IDLE;
const stateListeners = new Set<() => void>();

export const liveState = (): LiveState => state;
export function onLiveState(fn: () => void): () => void {
  stateListeners.add(fn);
  return () => {
    stateListeners.delete(fn);
  };
}
function setState(patch: Partial<LiveState>): void {
  state = { ...state, ...patch };
  for (const fn of stateListeners) fn();
}

// ---------- a joined room ----------

type LiveKit = typeof import("livekit-client");

interface Line {
  track: Track;
  cue: Cue;
}

class Session {
  readonly tracks: Track[] = [];
  private lines = new Map<string, Line>();
  /** Segments already final, so a late copy (sent both ways) doesn't show twice. */
  private finished = new Set<string>();
  /** Tracks by speaker and script: "alice|rtl". */
  private byVoice = new Map<string, Track>();
  private dirty = new Set<Track>();
  private flushTimer: number | undefined;
  private audio = new Map<RemoteTrack, HTMLMediaElement>();
  private sawStreams = false;
  private left = false;

  constructor(
    private readonly lk: LiveKit,
    readonly room: Room,
    readonly path: string,
  ) {
    const { RoomEvent } = lk;
    room
      .on(RoomEvent.TrackSubscribed, (track) => this.onTrack(track, true))
      .on(RoomEvent.TrackUnsubscribed, (track) => this.onTrack(track, false))
      .on(RoomEvent.TrackMuted, () => this.refresh())
      .on(RoomEvent.TrackUnmuted, () => this.refresh())
      .on(RoomEvent.ParticipantDisconnected, () => this.refresh())
      .on(RoomEvent.ActiveSpeakersChanged, () => this.refresh())
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setState({ audioBlocked: !room.canPlaybackAudio }))
      .on(RoomEvent.Reconnecting, () => {
        engine.setLoading(true);
        setState({ status: "reconnecting" });
      })
      .on(RoomEvent.Reconnected, () => {
        engine.setLoading(false);
        this.refresh();
      })
      .on(RoomEvent.Disconnected, (reason) => this.onDisconnected(reason))
      // Older agents send transcriptions this way; newer ones use text streams, which win.
      .on(RoomEvent.TranscriptionReceived, (segments, participant) => this.onLegacySegments(segments, participant));
    room.registerTextStreamHandler(TRANSCRIPTION_TOPIC, (reader, from) => {
      void this.readStream(reader, from.identity);
    });
  }

  // ---------- picture and sound ----------

  private onTrack(track: RemoteTrack, subscribed: boolean): void {
    if (track.kind === this.lk.Track.Kind.Audio) {
      if (subscribed && !this.audio.has(track)) {
        const el = track.attach();
        this.audio.set(track, el);
        engine.addLiveAudio(el);
      } else if (!subscribed) {
        const el = this.audio.get(track);
        this.audio.delete(track);
        if (el) engine.removeLiveAudio(el);
        track.detach();
      }
    }
    this.refresh();
  }

  /** Picks the picture (a shared screen before a camera) and works out what to show. */
  refresh(): void {
    if (this.left || state.status === "ended") return;
    const { Track } = this.lk;
    let video: MediaStreamTrack | null = null;
    let screen = false;
    let hearing: Participant | null = null;
    for (const p of this.room.remoteParticipants.values()) {
      for (const pub of p.trackPublications.values()) {
        if (!pub.track || !pub.isSubscribed || pub.isMuted) continue;
        if (pub.kind === Track.Kind.Video) {
          const isScreen = pub.source === Track.Source.ScreenShare;
          if (!video || (isScreen && !screen)) {
            video = pub.track.mediaStreamTrack;
            screen = isScreen;
          }
        } else if (pub.kind === Track.Kind.Audio && (!hearing || p.isSpeaking)) {
          hearing = p;
        }
      }
    }
    engine.setLiveVideo(video);
    const speaker = this.room.activeSpeakers.find((p) => !p.isLocal) ?? hearing;
    setState({
      status: video || hearing ? "playing" : "waiting",
      video: !!video,
      speaker: speaker ? speaker.name || speaker.identity : null,
      audioBlocked: !this.room.canPlaybackAudio,
    });
  }

  private onDisconnected(reason?: DisconnectReason): void {
    engine.setLoading(false);
    if (this.left) return;
    const R = this.lk.DisconnectReason;
    const why =
      reason === R.ROOM_DELETED
        ? t("liveEndedByHost")
        : reason === R.PARTICIPANT_REMOVED
          ? t("liveRemoved")
          : reason === R.DUPLICATE_IDENTITY
            ? t("liveDuplicate")
            : t("liveConnectionLost");
    engine.setLiveVideo(null);
    setState({ status: "ended", endReason: why, video: false, speaker: null });
  }

  // ---------- transcriptions ----------

  private async readStream(reader: TextStreamReader, identity: string): Promise<void> {
    this.sawStreams = true;
    const attrs = reader.info.attributes ?? {};
    const id = attrs["lk.segment_id"] ?? reader.info.id;
    const final = attrs["lk.transcription_final"] === "true";
    // Not part of LiveKit's protocol, but lets an agent say which language it sends.
    const lang = attrs["lk.language"] ?? attrs["language"];
    // Each stream carries the whole line so far; a later stream for the same segment replaces it.
    let text = "";
    try {
      for await (const chunk of reader) {
        text += chunkText(chunk);
        this.onSegment(identity, id, text, false, lang);
      }
    } catch {
      // The stream broke off (a reconnection); keep what arrived.
    }
    this.onSegment(identity, id, text, final, lang);
  }

  private onLegacySegments(segments: TranscriptionSegment[], participant?: Participant): void {
    if (this.sawStreams || !participant) return;
    for (const s of segments) this.onSegment(participant.identity, s.id, s.text, s.final, s.language);
  }

  /** A line was said or corrected. It is timed by when it is heard here, since live time has no other clock. */
  private onSegment(identity: string, id: string, raw: string, final: boolean, lang?: string): void {
    if (this.left || this.finished.has(id)) return;
    const text = raw.replace(/\s+/g, " ").trim();
    const now = engine.liveTime();
    let line = this.lines.get(id);
    if (!line) {
      if (!text) return;
      const track = this.trackFor(identity, text, lang);
      const prev = track.cues[track.cues.length - 1];
      // The previous line gives way to this one.
      if (prev && prev.end > now) prev.end = Math.max(prev.start + 0.2, now);
      line = { track, cue: { start: now, end: now + INTERIM_HOLD, text } };
      track.cues.push(line.cue);
      this.lines.set(id, line);
    } else {
      if (text) line.cue.text = text;
      const isLast = line.track.cues[line.track.cues.length - 1] === line.cue;
      // Long enough to read: about 15 characters a second, 1.5 to 6 seconds.
      const hold = final ? Math.min(6, Math.max(1.5, line.cue.text.length / 15)) : INTERIM_HOLD;
      if (isLast) line.cue.end = Math.max(line.cue.end, now + hold);
    }
    if (final) {
      this.lines.delete(id);
      this.finished.add(id);
    }
    this.dirty.add(line.track);
    this.scheduleFlush();
  }

  private trackFor(identity: string, text: string, lang?: string): Track {
    const rtl = lang ? isRtlLang(lang.slice(0, 2).toLowerCase()) : isMostlyRtl([text]);
    const voice = `${identity}|${rtl ? "rtl" : "ltr"}`;
    const known = this.byVoice.get(voice);
    if (known) return known;
    // Without a language tag, guess from the script, as Beyt does for untagged subtitle files.
    const code = lang ? lang.slice(0, 2).toLowerCase() : rtl ? "fa" : "en";
    const speaker = this.room.getParticipantByIdentity(identity);
    const n = this.tracks.filter((tr) => tr.lang === code).length;
    const shown = this.tracks.filter((tr) => tr.defaultEnabled);
    const track: Track = {
      id: this.tracks.length,
      key: `${code}:live:${n}`,
      lang: code,
      detail: speaker?.name || identity,
      rtl,
      source: { kind: "live", participant: identity },
      status: "ready",
      error: null,
      // The first two languages heard show at once, like a video's two subtitle tracks.
      defaultEnabled: shown.length < 2 && !shown.some((tr) => tr.lang === code),
      added: false,
      cues: [],
    };
    this.tracks.push(track);
    this.byVoice.set(voice, track);
    return track;
  }

  /** Sends changed tracks to the player a few times a second, not on every word. */
  private scheduleFlush(): void {
    if (this.flushTimer !== undefined) return;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = undefined;
      for (const track of this.dirty) {
        // A copy, so views that compare tracks or cues notice the change.
        bus.emit("track-updated", { path: this.path, track: { ...track, cues: track.cues.map((c) => ({ ...c })) } });
      }
      this.dirty.clear();
    }, 150);
  }

  // ---------- leaving ----------

  async leave(): Promise<void> {
    if (this.left) return;
    this.left = true;
    clearTimeout(this.flushTimer);
    for (const [track, el] of this.audio) {
      engine.removeLiveAudio(el);
      track.detach();
    }
    this.audio.clear();
    this.room.unregisterTextStreamHandler(TRANSCRIPTION_TOPIC);
    await this.room.disconnect();
  }
}

/** Agents can send each chunk as JSON ({"text": …, "start_time": …}); the text is what's shown. */
function chunkText(chunk: string): string {
  if (!chunk.startsWith("{")) return chunk;
  try {
    const parsed = JSON.parse(chunk) as { text?: unknown };
    return typeof parsed.text === "string" ? parsed.text : chunk;
  } catch {
    return chunk;
  }
}

let session: Session | null = null;

/** The open room's subtitle tracks, which grow as new speakers or languages are heard. */
export const liveTracks = (): Track[] => session?.tracks ?? [];

/** Joins a registered room and starts playing it. Resolves once connected. */
export async function openLive(path: string, series: SeriesSettings | null): Promise<Media> {
  const target = rooms.get(path);
  if (!target) throw new Error(t("liveGone"));
  await leaveLive();
  setState({ status: "connecting" });

  let token: string;
  try {
    token = typeof target.token === "string" ? target.token : await target.token();
  } catch (e) {
    throw new Error(t("liveNoToken", { error: e instanceof Error ? e.message : String(e) }));
  }
  const lk = await import("livekit-client");
  const room = new lk.Room({ adaptiveStream: false, dynacast: false });
  const joined = new Session(lk, room, path);
  session = joined;
  engine.startLive();
  engine.setLoading(true);
  try {
    await room.connect(normalizeLiveUrl(target.url), token.trim(), { autoSubscribe: true });
  } catch (e) {
    if (session === joined) session = null;
    setState(IDLE);
    await joined.leave().catch(() => {});
    engine.unload();
    throw new Error(connectError(lk, e));
  } finally {
    engine.setLoading(false);
  }
  if (session !== joined) throw new Error(t("liveGone")); // Left while connecting.
  joined.refresh();

  const name = room.name || roomOfToken(token);
  return {
    path,
    title: target.title || name || t("liveRoom"),
    folder: LIVE_FOLDER,
    // A copy: the player adds the tracks it is sent to its own list.
    tracks: joined.tracks.slice(),
    resumedAt: null,
    series,
    live: true,
  };
}

function connectError(lk: LiveKit, e: unknown): string {
  const err = e as Partial<ConnectionError> | undefined;
  if (err && "reason" in err && err.reason === lk.ConnectionErrorReason.NotAllowed) return t("liveNotAllowed");
  return t("liveUnreachable");
}

/** Leaves the open room, if any. */
export async function leaveLive(): Promise<void> {
  const s = session;
  session = null;
  if (s) {
    setState(IDLE);
    await s.leave().catch(() => {});
  }
}

/** Starts the room's sound after the browser blocked it; must run in a click. */
export function startLiveAudio(): void {
  void session?.room.startAudio().then(() => setState({ audioBlocked: !session?.room.canPlaybackAudio }));
}

/** The address of the open room's server, for the file info dialog. */
export function liveServer(path: string): string | null {
  const room = rooms.get(path);
  return room ? normalizeLiveUrl(room.url) : null;
}
