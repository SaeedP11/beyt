// Shapes shared with the Rust core (see src-tauri/src/media.rs, main.rs, store.rs).
import type { Action } from "./keymap";

export interface Cue {
  /** Seconds from the start of the video. */
  start: number;
  end: number;
  /** Lines separated by "\n", tags already stripped. */
  text: string;
}

export type TrackSource =
  | { kind: "file"; path: string }
  | { kind: "embedded"; stream: number; sid: number; codec: string; forced: boolean; default: boolean }
  /** Live transcription from a LiveKit room, by the participant who is speaking. */
  | { kind: "live"; participant: string };

export type TrackStatus = "ready" | "loading" | "image" | "failed";

export interface Track {
  id: number;
  /** Stable across a series' episodes, e.g. "fa:file:0". */
  key: string;
  /** Two-letter code when known, else the raw tag, else "und". */
  lang: string;
  /** File name or embedded title. */
  detail: string;
  /** What the source calls the track. Shown alone, in place of the language and `detail`. */
  title?: string;
  rtl: boolean;
  source: TrackSource;
  status: TrackStatus;
  error: string | null;
  defaultEnabled: boolean;
  /** A file the user added by hand, so it can be removed again. */
  added: boolean;
  /** Sorted by start. */
  cues: Cue[];
}

export interface Media {
  path: string;
  title: string;
  folder: string;
  tracks: Track[];
  resumedAt: number | null;
  series: SeriesSettings | null;
  /** A LiveKit room: no timeline, and subtitle tracks arrive as people speak. */
  live?: boolean;
}

export interface TrackUpdate {
  path: string;
  track: Track;
}

export interface BufferedRange {
  start: number;
  end: number;
}

/** The `playback` event payload. */
export interface Playback {
  time: number;
  paused: boolean;
  speed: number;
  duration: number;
  eof: boolean;
  /** True while the player is stalled/buffering and playback time is not advancing. */
  buffering?: boolean;
  /** Ready downloaded/buffered time ranges in seconds, when supported by the backend/media. */
  buffered?: BufferedRange[];
  /** A live room: there is nothing to seek to, and `duration` is 0. */
  live?: boolean;
}

export interface FolderEntry {
  path: string;
  name: string;
  /** Shown in place of `name`. */
  title?: string;
  isDir: boolean;
  position?: number;
  duration?: number;
}

export interface Folder {
  path: string;
  parent: string | null;
  entries: FolderEntry[];
}

export interface Recent {
  path: string;
  title: string;
  position: number;
  duration: number;
  updatedAt: number;
}

export type Position = "top" | "bottom";
export type Mode = "show" | "blur" | "hide";

export interface TrackStyle {
  enabled: boolean;
  position: Position;
  /** Font size in CSS pixels. */
  size: number;
  color: string;
  mode: Mode;
  boxed: boolean;
  /** Timing offset in seconds; positive shows the subtitle later. */
  offset: number;
}

/** The picture's shape: the best fit for the screen (filling it when that
 *  crops little), the video's own, a forced width:height ratio, zoomed in to
 *  fill the screen (cropping), or stretched to it. */
export type Aspect = "auto" | "original" | "16:9" | "4:3" | "fill" | "stretch";

/** Saved per series folder: track styles keyed by track key and the audio
 *  track last chosen (matched by language and title). */
export interface SeriesSettings {
  tracks: Record<string, TrackStyle>;
  audio?: AudioChoice;
}

export interface AudioChoice {
  lang: string;
  detail: string;
}

/** An audio track of the open video (see src-tauri/src/audio.rs). */
export interface AudioTrack {
  /** The player's id, used to select it. */
  id: number;
  /** Two-letter code when known, else the raw tag, else "und". */
  lang: string;
  /** The track's title, or an audio file's name. */
  detail: string;
  codec: string | null;
  channels: number | null;
  default: boolean;
  selected: boolean;
  /** The player can decode it. */
  supported: boolean;
  /** The audio file it comes from, when it isn't part of the video. */
  file: string | null;
  /** A file the user added, so it can be removed again. */
  added: boolean;
}

export interface AudioUpdate {
  path: string;
  tracks: AudioTrack[];
}

export interface DictEntry {
  fa: string;
  pos: string;
  roman: string | null;
  glosses: string[];
}

export interface Lookup {
  word: string;
  /** The form that matched ("run" for "running"), or null when nothing did. */
  matched: string | null;
  entries: DictEntry[];
}

/** A clicked subtitle word with what is needed to look it up and save it. */
export interface PickedWord {
  word: string;
  lang: string;
  rtl: boolean;
  /** The whole subtitle line the word is in. */
  sentence: string;
  /** The other language's line shown at the same time, if any. */
  translation: string | null;
  /** The line's span in video time (offsets applied). */
  start: number;
  end: number;
}

export interface NewVocab {
  word: string | null;
  meaning: string | null;
  sentence: string;
  translation: string | null;
  lang: string;
  video: string;
  start: number;
  end: number;
}

export interface VocabItem extends NewVocab {
  id: number;
  /** File names in the vocab media folder. */
  screenshot: string | null;
  audio: string | null;
  createdAt: number;
  exported: boolean;
}

export interface AnkiResult {
  added: number[];
  skipped: number;
}

/** A video's headers and name, for finding subtitles that fit it (see info.rs). */
export interface FileInfo {
  name: string;
  folder: string;
  size: number;
  container: string | null;
  duration: number | null;
  bitrate: number | null;
  titleTag: string | null;
  release: Release;
  /** OpenSubtitles "moviehash". */
  hash: string | null;
  video: VideoStream[];
  audio: AudioStream[];
  subtitles: SubtitleStream[];
}

export interface Release {
  title: string | null;
  year: number | null;
  season: number | null;
  episode: number | null;
  resolution: string | null;
  source: string | null;
  group: string | null;
}

export interface VideoStream {
  codec: string;
  profile: string | null;
  width: number;
  height: number;
  fps: number | null;
  bitDepth: number | null;
  hdr: boolean;
}

export interface AudioStream {
  lang: string;
  codec: string;
  channels: number | null;
  sampleRate: number | null;
  title: string | null;
  default: boolean;
}

export interface SubtitleStream {
  lang: string;
  codec: string;
  title: string | null;
  forced: boolean;
}

/** A subtitle file judged against the video's soundtrack (see sync.rs). */
export interface Candidate {
  path: string;
  name: string;
  lang: string;
  cues: number;
  /** 0–100. */
  score: number;
  /** Seconds; apply as the track's offset. */
  offset: number;
  /** Audio samples that agree on `offset`, out of `samples`. */
  agree: number;
  samples: number;
  verdict: "inSync" | "shifted" | "drifts" | "noMatch" | "unreadable";
  reasons: MatchReason[];
}

export interface MatchReasonPartial {
  kind: "partial";
  percent: number;
}

export type MatchReason =
  | { kind: "sameRelease"; group: string }
  | { kind: "otherEpisode"; subtitle: string; video: string }
  | { kind: "frameRate"; subtitle: number; video: number }
  | { kind: "endsAfter"; seconds: number }
  | MatchReasonPartial
  | { kind: "error"; message: string };

/** State for a player feature, button, or action.
 *  - `true` / `"enabled"`: Visible in UI and interactive/allowed.
 *  - `"disabled"`: Visible in UI in a disabled state; underlying action is blocked.
 *  - `false` / `"hidden"`: Hidden from UI and underlying action is blocked. */
export type FeatureState = boolean | "enabled" | "disabled" | "hidden";

/** Resolved normalized state for a player feature or action. */
export type ResolvedFeatureState = "enabled" | "disabled" | "hidden";

/** Configurable optional features, UI controls, and actions for the Beyt player. */
export interface PlayerFeatures {
  /** Default state for any feature or action not explicitly configured. Default: "enabled" */
  all?: FeatureState;
  /** Fine-grained per-action overrides for any keyboard/programmatic Action. */
  actions?: Partial<Record<Action, FeatureState>>;

  /** Top bar back button (`back` action). Default: true */
  backButton?: FeatureState;
  /** Top bar media title. Default: true */
  title?: FeatureState;
  /** Mobile screen lock button (`lock` action). Default: true */
  lock?: FeatureState;

  /** Play/pause toggle button (`togglePause` action). Default: true */
  playPause?: FeatureState;
  /** Current time and duration label. Default: true */
  time?: FeatureState;
  /** Timeline seek scrubber bar and seek actions (`seekBack`, `seekForward`, `restart`). Default: true */
  seekBar?: FeatureState;
  /** Auto-pause at end of subtitle line toggle button (`autoPause` action). Default: true */
  autoPause?: FeatureState;
  /** Transcript view toggle button and sidebar (`transcript` action). Default: true */
  transcript?: FeatureState;
  /** Subtitle tracks selector button, panel, and subtitle adjustment actions. Default: true */
  subtitles?: FeatureState;
  /** Playback speed button, menu, speed shortcuts, and hold-to-2x gesture. Default: true */
  speed?: FeatureState;
  /** Video quality selector button and menu for HLS streams. Default: true */
  quality?: FeatureState;
  /** Audio track selector button, menu, and `cycleAudio` action. Default: true */
  audioTracks?: FeatureState;
  /** Aspect ratio selector button, menu, and `aspect` action. Default: true */
  aspectRatio?: FeatureState;
  /** File info dialog button (`info` action). Default: true */
  fileInfo?: FeatureState;
  /** Keyboard shortcuts help dialog button (`help` action). Default: true */
  shortcuts?: FeatureState;
  /** Settings dialog button (`settings` action). Default: true */
  settings?: FeatureState;
  /** Fullscreen toggle button (`fullscreen` action and double-click). Default: true */
  fullscreen?: FeatureState;
  /** Narrow-screen overflow `⋯` menu button. Default: true */
  moreMenu?: FeatureState;

  /** Volume up/down/mute actions and wheel/swipe volume gestures. Default: true */
  volume?: FeatureState;
  /** Brightness up/down actions and wheel/swipe brightness gestures. Default: true */
  brightness?: FeatureState;
  /** Subtitle line navigation (`prevLine`, `nextLine`, `replayLine`, swipe, play line). Default: true */
  lineNavigation?: FeatureState;
  /** Save subtitle line to vocabulary (`saveLine` action and context menu). Default: true */
  saveLine?: FeatureState;
  /** Copy subtitle line in context menu. Default: true */
  copyLine?: FeatureState;
  /** External translate subtitle line in context menu (Android). Default: true */
  translateLine?: FeatureState;
  /** Quit/close player action (`quit`). Default: true */
  quit?: FeatureState;

  /** On-screen subtitle overlay tracks (subs-top and subs-bottom). Default: true */
  subtitlesOverlay?: FeatureState;
  /** Word click popup for dictionary lookups and saving. Default: true */
  wordLookup?: FeatureState;
  /** Offline dictionary installation/status UI and lookup support. Default: true */
  dictionary?: FeatureState;
  /** Add subtitle file button and remove added subtitle button in SubtitlePanel. Default: true */
  addSubtitle?: FeatureState;
  /** "Find the best match" subtitle matching button and dialog in SubtitlePanel. Default: true */
  matchSubtitle?: FeatureState;
  /** "Add audio file" and remove added audio actions in Audio menu. Default: true */
  addAudio?: FeatureState;
  /** UI language switcher row in General Settings. Default: true */
  languageSettings?: FeatureState;
  /** Theme switcher row in General Settings. Default: true */
  themeSettings?: FeatureState;
  /** Default video player row in General Settings (only shown when OS/runtime supports it). Default: true */
  defaultPlayerSettings?: FeatureState;
  /** Hardware decoding row in Playback Settings (only shown on desktop Tauri). Default: true */
  hardwareDecodingSettings?: FeatureState;
  /** Learning tab in Settings dialog/page. Default: true */
  learningSettings?: FeatureState;
  /** Anki tab in Settings dialog/page. Default: true */
  ankiSettings?: FeatureState;
  /** Data tab in Settings dialog/page (hidden automatically in browser). Default: true */
  dataSettings?: FeatureState;
  /** Right-click app context menu. Default: true */
  contextMenu?: FeatureState;
  /** Mouse wheel and touch gesture controls (volume, brightness, seek). Default: true */
  gestures?: FeatureState;
  /** "Up Next" episode countdown card. Default: true */
  upNext?: FeatureState;
  /** "Join live room" button in the library, for LiveKit rooms (browser build only). Default: true */
  liveRooms?: FeatureState;
}

export type BeytFeatures = PlayerFeatures;

