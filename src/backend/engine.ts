// The browser's stand-in for mpv: one <video> element, and the same
// `playback` events the Rust core sends, so the overlay and the controls
// behave identically.

import type { Aspect, AudioTrack, BufferedRange, Playback } from "../types";
import { expectedSpeed, levelForSpeed, onNetworkChange, rememberSpeed } from "./network-speed";
import { qualityLabel } from "./quality-label";

type Listener<T> = (payload: T) => void;

/** A tiny event bus with the same shape as Tauri's `listen`. */
export class Bus {
  private listeners = new Map<string, Set<Listener<never>>>();

  on<T>(name: string, cb: Listener<T>): () => void {
    const set = this.listeners.get(name) ?? new Set();
    set.add(cb as Listener<never>);
    this.listeners.set(name, set);
    return () => set.delete(cb as Listener<never>);
  }

  emit<T>(name: string, payload: T): void {
    for (const cb of this.listeners.get(name) ?? []) (cb as Listener<T>)(payload);
  }
}

export const bus = new Bus();

/** Brightness range of the picture, in percent (the desktop's mpv range). */
export const VIDEO_BRIGHTNESS = { min: 50, max: 115 };

export interface HlsQualityLevel {
  index: number;
  height: number;
  width: number;
  bitrate: number;
  label: string;
}

export interface HlsQualityState {
  levels: HlsQualityLevel[];
  /** -1 means Auto (ABR). */
  currentLevel: number;
  /** Currently playing level index (-1 if unknown). */
  activeLevel: number;
}

const EMPTY_QUALITY: HlsQualityState = { levels: [], currentLevel: -1, activeLevel: -1 };

interface HlsInstance {
  destroy: () => void;
  loadSource: (url: string) => void;
  attachMedia: (video: HTMLVideoElement) => void;
  on: (event: string, listener: (event: string, data: Record<string, unknown>) => void) => void;
  levels: Array<{ height?: number; width?: number; bitrate?: number; name?: string }>;
  currentLevel: number;
  /** Quality of what loads next; -1 = automatic. Does not interrupt the picture. */
  nextLevel: number;
  /** Quality of the first part to load. */
  startLevel: number;
  /** Where automatic quality falls back to when no quality fits the speed. */
  firstLevel: number;
  /** Measured speed in bits per second. Setting it starts the measurement over from that value. */
  bandwidthEstimate: number;
  /** What `bandwidthEstimate` says until something has been measured. */
  readonly abrEwmaDefaultEstimate: number;
  audioTracks?: HlsAudioTrack[];
  /** The playing track's place in `audioTracks`. */
  audioTrack: number;
}

interface HlsAudioTrack {
  name?: string;
  lang?: string;
  default?: boolean;
  audioCodec?: string;
}

/** What a stream's track name says besides its language: "English (commentary)" → "commentary". */
function audioDetail(name: string, lang: string): string {
  let language = lang;
  try {
    language = new Intl.DisplayNames(["en"], { type: "language" }).of(lang) ?? lang;
  } catch {
    // Not a language code: the name stays whole.
  }
  const rest = name.toLowerCase().startsWith(language.toLowerCase()) ? name.slice(language.length).trim() : name.trim();
  return /^\((.*)\)$/.exec(rest)?.[1] ?? rest;
}

class Engine {
  readonly video: HTMLVideoElement;
  private hls: HlsInstance | null = null;
  private stopNetworkWatch: (() => void) | null = null;
  private objectUrl: string | null = null;
  private releaseUrl: (() => void) | null = null;
  private brightness = 100;
  private aspect: Aspect = "auto";
  private volumeLevel = 100;
  private lastEmit = 0;
  private loadingState = false;
  private loadingListeners = new Set<(loading: boolean) => void>();
  private qualityState: HlsQualityState = EMPTY_QUALITY;
  private qualityListeners = new Set<() => void>();
  /** A LiveKit room is playing (see live.ts). The room supplies the tracks;
   *  the time is how long the viewer has watched, since a live stream has no
   *  timeline of its own and may have no picture to count frames by. */
  private live: { audio: Set<HTMLMediaElement>; started: number; pausedAt: number | null } | null = null;

  constructor() {
    const v = document.createElement("video");
    v.playsInline = true;
    v.preload = "auto";
    v.style.cssText = "width:100%;height:100%;background:#000;display:block";
    this.video = v;
    const emit = () => this.emit();
    for (const e of [
      "play",
      "playing",
      "pause",
      "canplay",
      "seeked",
      "ratechange",
      "durationchange",
      "loadedmetadata",
      "loadeddata",
      "ended",
      "volumechange",
      "emptied",
    ]) {
      v.addEventListener(e, emit);
    }
    // Emit buffered chunk progress at most ~4Hz so downloading segments show on the timeline even when paused.
    v.addEventListener("progress", () => {
      if (performance.now() - this.lastEmit > 250) this.emit();
    });
    // In a live room the connection decides what counts as loading, not the element.
    const startLoading = () => !this.live && this.setLoading(true);
    const stopLoading = () => !this.live && this.setLoading(false);
    for (const e of ["loadstart", "waiting", "seeking"]) {
      v.addEventListener(e, startLoading);
    }
    // Only mark as buffering on `stalled` if the element actually lacks future frames.
    v.addEventListener("stalled", () => {
      if (v.readyState < 3) startLoading();
    });
    for (const e of ["canplay", "playing", "seeked", "ended", "error"]) {
      v.addEventListener(e, stopLoading);
    }
    // A live room's sound plays from its own elements, which follow the video's volume.
    v.addEventListener("volumechange", () => {
      for (const el of this.live?.audio ?? []) {
        el.volume = v.volume;
        el.muted = v.muted;
      }
    });
    // The desktop core reports a few times a second; the overlay extrapolates between.
    v.addEventListener("timeupdate", () => {
      if (!this.live && this.loadingState && !v.paused && !v.seeking && v.readyState >= 3) {
        this.setLoading(false);
      }
      if (performance.now() - this.lastEmit > 250) this.emit();
    });
  }

  isLoading(): boolean {
    return this.loadingState;
  }

  onLoading(fn: (loading: boolean) => void): () => void {
    this.loadingListeners.add(fn);
    return () => {
      this.loadingListeners.delete(fn);
    };
  }

  /** Shows or hides the spinner. Live rooms set it while they connect. */
  setLoading(next: boolean): void {
    if (this.loadingState === next) return;
    this.loadingState = next;
    for (const fn of this.loadingListeners) fn(next);
    this.emit();
  }

  getQuality(): HlsQualityState {
    return this.qualityState;
  }

  onQuality(fn: () => void): () => void {
    this.qualityListeners.add(fn);
    return () => {
      this.qualityListeners.delete(fn);
    };
  }

  setQuality(levelIndex: number): void {
    if (!this.hls) return;
    // Not `currentLevel`: that throws away what is buffered and stops the picture.
    this.hls.nextLevel = levelIndex;
    this.setQualityState({ ...this.qualityState, currentLevel: levelIndex });
  }

  /** The languages of an HLS stream; empty when it has only one. */
  audioTracks(): AudioTrack[] {
    const hls = this.hls;
    return (hls?.audioTracks ?? []).map((a, id) => {
      const lang = a.lang || "und";
      return {
        id,
        lang,
        detail: audioDetail(a.name ?? "", lang),
        codec: a.audioCodec ?? null,
        channels: null,
        default: a.default ?? false,
        selected: id === hls!.audioTrack,
        supported: true,
        file: null,
        added: false,
      };
    });
  }

  selectAudio(id: number): void {
    if (!this.hls?.audioTracks?.[id]) throw new Error("no such audio track");
    this.hls.audioTrack = id;
  }

  private setQualityState(next: HlsQualityState): void {
    this.qualityState = next;
    for (const fn of this.qualityListeners) fn();
  }

  private readBuffered(): BufferedRange[] {
    const tr = this.video.buffered;
    const ranges: BufferedRange[] = [];
    for (let i = 0; i < tr.length; i++) {
      const start = tr.start(i);
      const end = tr.end(i);
      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        ranges.push({ start, end });
      }
    }
    return ranges;
  }

  snapshot(): Playback {
    const v = this.video;
    if (this.live) {
      return { time: this.liveTime(), paused: this.live.pausedAt !== null, speed: 1, duration: 0, eof: false, buffering: this.loadingState, live: true };
    }
    const buffered = this.readBuffered();
    const buffering = this.loadingState || v.seeking || (!v.paused && !v.ended && v.readyState < 3);
    return {
      time: v.currentTime || 0,
      paused: v.paused,
      speed: v.playbackRate,
      duration: Number.isFinite(v.duration) ? v.duration : 0,
      eof: v.ended,
      buffering,
      ...(buffered.length > 0 ? { buffered } : {}),
    };
  }

  private emit(): void {
    this.lastEmit = performance.now();
    bus.emit("playback", this.snapshot());
  }

  /** Loads a file and starts playing at `start` seconds. Resolves once the headers are read. */
  async load(media: { name: string; url: string; release: () => void }, start: number | null): Promise<void> {
    this.setLoading(true);
    this.unload();
    this.setLoading(true);
    this.objectUrl = media.url;
    this.releaseUrl = media.release;
    const v = this.video;
    const isM3u8 = media.url.includes(".m3u8") || media.name.endsWith(".m3u8");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const HlsClass = typeof window !== "undefined" ? (window as any).Hls : null;

    if (isM3u8 && HlsClass && typeof HlsClass.isSupported === "function" && HlsClass.isSupported()) {
      const speed = expectedSpeed();
      const hls: HlsInstance = new HlsClass({
        enableWorker: true,
        lowLatencyMode: true,
        ...(speed && { abrEwmaDefaultEstimate: speed }),
      });
      this.hls = hls;
      this.stopNetworkWatch = onNetworkChange(() => {
        const next = expectedSpeed();
        if (next) hls.bandwidthEstimate = next;
      });
      const manifestEvent = HlsClass.Events?.MANIFEST_PARSED ?? "hlsManifestParsed";
      const levelSwitchedEvent = HlsClass.Events?.LEVEL_SWITCHED ?? "hlsLevelSwitched";
      hls.on(manifestEvent, () => {
        const levels: HlsQualityLevel[] = (hls.levels ?? []).map((lvl, index) => {
          const height = lvl.height ?? 0;
          const width = lvl.width ?? 0;
          const bitrate = lvl.bitrate ?? 0;
          const label = qualityLabel(lvl) ?? (bitrate > 0 ? `${Math.round(bitrate / 1000)} kbps` : `Level ${index + 1}`);
          return { index, height, width, bitrate, label };
        });
        if (levels.length > 1) {
          const bitrates = levels.map((l) => l.bitrate);
          if (speed) hls.startLevel = levelForSpeed(bitrates, speed);
          // By default this is the playlist's first quality, usually the heaviest.
          hls.firstLevel = levelForSpeed(bitrates, 0);
        }
        this.setQualityState({
          levels,
          currentLevel: hls.currentLevel ?? -1,
          activeLevel: hls.currentLevel ?? -1,
        });
      });
      hls.on(levelSwitchedEvent, (_event, data) => {
        const level = typeof data?.level === "number" ? data.level : -1;
        if (this.qualityState.activeLevel !== level) {
          this.setQualityState({ ...this.qualityState, activeLevel: level });
        }
      });
      hls.on(HlsClass.Events?.FRAG_BUFFERED ?? "hlsFragBuffered", () => {
        const measured = hls.bandwidthEstimate;
        if (measured !== hls.abrEwmaDefaultEstimate) rememberSpeed(measured);
      });
      const audioChanged = () => {
        if (this.hls === hls) bus.emit("audio-tracks", this.audioTracks());
      };
      hls.on(HlsClass.Events?.AUDIO_TRACKS_UPDATED ?? "hlsAudioTracksUpdated", audioChanged);
      hls.on(HlsClass.Events?.AUDIO_TRACK_SWITCHED ?? "hlsAudioTrackSwitched", audioChanged);
      hls.loadSource(media.url);
      hls.attachMedia(v);
    } else {
      v.src = media.url;
    }

    this.applyAspect();
    await new Promise<void>((resolve, reject) => {
      let done = false;
      const ok = () => {
        if (done) return;
        done = true;
        cleanup();
        resolve();
      };
      const bad = () => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error(`This browser can't play ${media.name}. Try an MP4 or WebM file.`));
      };
      const cleanup = () => {
        v.removeEventListener("loadedmetadata", ok);
        v.removeEventListener("canplay", ok);
        v.removeEventListener("error", bad);
      };
      if (v.readyState >= 1) return ok();
      v.addEventListener("loadedmetadata", ok);
      v.addEventListener("canplay", ok);
      v.addEventListener("error", bad);
    });
    if (start) v.currentTime = start;
    void v.play().catch(() => this.emit()); // Autoplay can be blocked until the first click.
    this.emit();
  }

  // ---------- live rooms ----------

  /** Starts playing a live room; its tracks come in through `setLiveVideo` and `addLiveAudio`. */
  startLive(): void {
    this.unload();
    this.live = { audio: new Set(), started: performance.now(), pausedAt: null };
    this.objectUrl = "live";
    this.applyAspect();
    this.emit();
  }

  get isLive(): boolean {
    return this.live !== null;
  }

  /** Seconds watched since joining, not counting pauses. Live subtitles are timed by it. */
  liveTime(): number {
    if (!this.live) return 0;
    return this.live.pausedAt ?? (performance.now() - this.live.started) / 1000;
  }

  /** Shows a participant's camera or screen, or nothing. */
  setLiveVideo(track: MediaStreamTrack | null): void {
    if (!this.live) return;
    const v = this.video;
    const shown = (v.srcObject as MediaStream | null)?.getVideoTracks()[0] ?? null;
    if (shown === track) return;
    v.srcObject = track ? new MediaStream([track]) : null;
    if (track && this.live.pausedAt === null) void v.play().catch(() => this.emit());
  }

  /** Plays a participant's audio element at the video's volume. */
  addLiveAudio(el: HTMLMediaElement): void {
    if (!this.live) return;
    el.volume = this.video.volume;
    el.muted = this.video.muted;
    this.live.audio.add(el);
    if (this.live.pausedAt !== null) el.pause();
  }

  removeLiveAudio(el: HTMLMediaElement): void {
    el.pause();
    this.live?.audio.delete(el);
  }

  /** Pausing a live room freezes the picture and the sound; playing again
   *  jumps back to what is happening now. */
  private setLivePause(paused: boolean): void {
    const live = this.live!;
    if (paused === (live.pausedAt !== null)) return;
    if (paused) {
      live.pausedAt = this.liveTime();
      this.video.pause();
      for (const el of live.audio) el.pause();
    } else {
      live.started = performance.now() - live.pausedAt! * 1000;
      live.pausedAt = null;
      if (this.video.srcObject) void this.video.play().catch(() => {});
      for (const el of live.audio) void el.play().catch(() => {});
    }
    this.emit();
  }

  unload(): void {
    this.setLoading(false);
    this.setQualityState(EMPTY_QUALITY);
    if (this.live) {
      for (const el of this.live.audio) el.pause();
      this.live = null;
      this.video.srcObject = null;
    }
    this.stopNetworkWatch?.();
    this.stopNetworkWatch = null;
    if (this.hls) {
      try {
        this.hls.destroy();
      } catch (_) {}
      this.hls = null;
    }
    this.video.pause();
    this.video.removeAttribute("src");
    this.video.load();
    this.releaseUrl?.();
    this.releaseUrl = null;
    this.objectUrl = null;
  }

  get time(): number {
    return this.video.currentTime || 0;
  }
  get duration(): number {
    return Number.isFinite(this.video.duration) ? this.video.duration : 0;
  }
  get loaded(): boolean {
    return this.objectUrl !== null;
  }

  get paused(): boolean {
    return this.live ? this.live.pausedAt !== null : this.video.paused;
  }
  setPause(paused: boolean): void {
    if (this.live) this.setLivePause(paused);
    else if (paused) this.video.pause();
    else void this.video.play();
  }
  seek(time: number): void {
    if (this.live) return;
    this.video.currentTime = Math.max(0, time);
  }

  /** Volume in percent; the page can't amplify, so it stops at 100. */
  setVolume(level: number): number {
    this.volumeLevel = Math.min(100, Math.max(0, level));
    this.video.volume = this.volumeLevel / 100;
    return this.volumeLevel;
  }
  get volume(): number {
    return this.volumeLevel;
  }
  setSpeed(speed: number): number {
    if (this.live) return 1;
    this.video.playbackRate = Math.min(4, Math.max(0.25, speed));
    return this.video.playbackRate;
  }

  setBrightness(level: number): number {
    this.brightness = Math.min(VIDEO_BRIGHTNESS.max, Math.max(VIDEO_BRIGHTNESS.min, Math.round(level)));
    this.video.style.filter = `brightness(${this.brightness / 100})`;
    return this.brightness;
  }
  get pictureBrightness(): number {
    return this.brightness;
  }

  setAspect(aspect: Aspect): void {
    this.aspect = aspect;
    this.applyAspect();
  }

  private applyAspect(): void {
    const s = this.video.style;
    const ratio = /^(\d+):(\d+)$/.exec(this.aspect);
    s.objectFit = this.aspect === "fill" ? "cover" : this.aspect === "stretch" ? "fill" : "contain";
    if (ratio) {
      // A forced ratio: stretch the picture to that shape, then fit it in the window.
      s.objectFit = "fill";
      s.aspectRatio = `${ratio[1]} / ${ratio[2]}`;
      s.margin = "auto";
      s.width = "auto";
      s.height = "auto";
      s.maxWidth = "100%";
      s.maxHeight = "100%";
      s.position = "absolute";
      s.inset = "0";
    } else {
      s.aspectRatio = s.margin = s.maxWidth = s.maxHeight = s.inset = "";
      s.position = "";
      s.width = s.height = "100%";
    }
  }

  /** A JPEG frame at `at` seconds (null: now) as a data URL; used for thumbnails and cards. */
  frame(video: HTMLVideoElement, maxWidth: number): string {
    const scale = Math.min(1, maxWidth / (video.videoWidth || maxWidth));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((video.videoWidth || maxWidth) * scale);
    canvas.height = Math.round((video.videoHeight || (maxWidth * 9) / 16) * scale);
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  }
}

export const engine = new Engine();
