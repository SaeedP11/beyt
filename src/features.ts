import { isTauri } from "./api";
import type { Action } from "./keymap";
import type { FeatureState, PlayerFeatures, ResolvedFeatureState } from "./types";

export type FeatureKey = Exclude<keyof PlayerFeatures, "all" | "actions">;

/** Maps every keyboard/programmatic Action to its controlling PlayerFeatures key. */
export const ACTION_TO_FEATURE: Record<Action, FeatureKey> = {
  togglePause: "playPause",
  seekBack: "seekBar",
  seekForward: "seekBar",
  restart: "seekBar",
  volumeUp: "volume",
  volumeDown: "volume",
  mute: "volume",
  brightnessUp: "brightness",
  brightnessDown: "brightness",
  speedDown: "speed",
  speedUp: "speed",
  speedReset: "speed",
  fullscreen: "fullscreen",
  aspect: "aspectRatio",
  cycleAudio: "audioTracks",
  lock: "lock",

  prevLine: "lineNavigation",
  nextLine: "lineNavigation",
  replayLine: "lineNavigation",
  nextTrack: "subtitles",
  offsetMinus: "subtitles",
  offsetPlus: "subtitles",
  cycleMode: "subtitles",
  togglePosition: "subtitles",
  subsUp: "subtitles",
  subsDown: "subtitles",

  autoPause: "autoPause",
  saveLine: "saveLine",

  subtitles: "subtitles",
  transcript: "transcript",
  info: "fileInfo",
  help: "shortcuts",
  settings: "settings",

  back: "backButton",
  quit: "quit",
};

/** Normalizes a boolean or string FeatureState into `"enabled" | "disabled" | "hidden"`. */
export function normalizeFeatureState(
  value: FeatureState | undefined,
  fallback: ResolvedFeatureState = "enabled",
): ResolvedFeatureState {
  if (value === undefined) return fallback;
  if (value === true || value === "enabled") return "enabled";
  if (value === false || value === "hidden") return "hidden";
  return "disabled";
}

/** Resolves the effective state of a PlayerFeatures key, falling back to `features.all` then `"enabled"`. */
export function resolveFeatureState(
  features: PlayerFeatures | undefined,
  key: FeatureKey,
): ResolvedFeatureState {
  const defaultState = normalizeFeatureState(features?.all, "enabled");
  const resolved = normalizeFeatureState(features?.[key], defaultState);
  // Fullscreen is disabled in browser builds.
  if (key === "fullscreen" && !isTauri && resolved === "enabled") {
    return "disabled";
  }
  return resolved;
}

/** Resolves the effective state of an Action, checking `features.actions[action]` before its feature group. */
export function resolveActionState(
  features: PlayerFeatures | undefined,
  action: Action,
): ResolvedFeatureState {
  const override = features?.actions?.[action];
  const resolved =
    override !== undefined
      ? normalizeFeatureState(override)
      : resolveFeatureState(features, ACTION_TO_FEATURE[action]);
  if (action === "fullscreen" && !isTauri && resolved === "enabled") {
    return "disabled";
  }
  return resolved;
}

export function isFeatureVisible(features: PlayerFeatures | undefined, key: FeatureKey): boolean {
  return resolveFeatureState(features, key) !== "hidden";
}

export function isFeatureEnabled(features: PlayerFeatures | undefined, key: FeatureKey): boolean {
  return resolveFeatureState(features, key) === "enabled";
}

export function isFeatureDisabled(features: PlayerFeatures | undefined, key: FeatureKey): boolean {
  return resolveFeatureState(features, key) === "disabled";
}

export function isActionVisible(features: PlayerFeatures | undefined, action: Action): boolean {
  return resolveActionState(features, action) !== "hidden";
}

export function isActionEnabled(features: PlayerFeatures | undefined, action: Action): boolean {
  return resolveActionState(features, action) === "enabled";
}

export function isActionDisabled(features: PlayerFeatures | undefined, action: Action): boolean {
  return resolveActionState(features, action) === "disabled";
}

export type SettingsSectionId = "general" | "playback" | "subtitles" | "learning" | "anki" | "shortcuts" | "data";

/** Whether a Settings section should be shown given the active feature flags and runtime environment. */
export function isSettingsSectionVisible(
  features: PlayerFeatures | undefined,
  section: SettingsSectionId,
  isTauriRuntime: boolean,
): boolean {
  switch (section) {
    case "learning":
      return isFeatureVisible(features, "learningSettings");
    case "anki":
      return isFeatureVisible(features, "ankiSettings");
    case "shortcuts":
      return isFeatureVisible(features, "shortcuts");
    case "data":
      // Data folder / local cache management only applies to native Tauri builds, never the browser.
      return isTauriRuntime && isFeatureVisible(features, "dataSettings");
    default:
      return true;
  }
}
