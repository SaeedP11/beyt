// App settings: typed defaults, persistence, and the side effects that make
// each setting take hold right away (CSS variables, language, mpv options).

import { useSyncExternalStore } from "react";

import { api, isAndroid } from "./api";
import { type Lang, defaultLang, setFollowsApp, setLang } from "./i18n";
import type { Keymap } from "./keymap";
import { type Theme, setTheme } from "./theme";
import type { Position } from "./types";
import { debounce } from "./ui";

export interface SubtitleDefault {
  position: Position;
  size: number;
  color: string;
  boxed: boolean;
}

export interface Settings {
  // General
  /** null follows the system language. */
  uiLanguage: Lang | null;
  /** null follows the system theme. */
  theme: Theme | null;
  resumePlayback: boolean;
  autoplayNext: boolean;
  autoplayDelay: number;
  seekStep: number;
  controlsHideDelay: number;
  // Playback
  hwdec: "auto-safe" | "no";
  defaultSpeed: number;
  defaultVolume: number;
  // Subtitles
  preferredLanguages: string[];
  fontPersian: string;
  fontLatin: string;
  /** Outline thickness in px; 0 for none. */
  outline: number;
  /** Space between stacked tracks, in em. */
  trackGap: number;
  /** Distance of the bottom stack from the bottom edge, in % of height. */
  bottomMargin: number;
  /** Distance of the top stack from the top edge, in % of height. */
  topMargin: number;
  subtitleDefaults: { fa: SubtitleDefault; en: SubtitleDefault; other: SubtitleDefault };
  // Learning
  autoPauseDefault: boolean;
  popupPauses: boolean;
  /** Milliseconds of audio kept around a saved line. */
  clipPadding: number;
  saveScreenshots: boolean;
  // Anki
  ankiUrl: string;
  ankiDeck: string;
  // Shortcuts
  keymap: Keymap;
}

export const DEFAULTS: Settings = {
  uiLanguage: null,
  theme: null,
  resumePlayback: true,
  autoplayNext: true,
  autoplayDelay: 5,
  seekStep: 5,
  controlsHideDelay: 2.5,
  hwdec: "auto-safe",
  defaultSpeed: 1,
  defaultVolume: 100,
  preferredLanguages: ["fa"],
  fontPersian: "Vazirmatn",
  fontLatin: "Inter",
  outline: 2,
  trackGap: 0.35,
  bottomMargin: 6,
  topMargin: 5,
  subtitleDefaults: {
    fa: { position: "bottom", size: 19, color: "#ffffff", boxed: false },
    en: { position: "bottom", size: 19, color: "#ffe9a8", boxed: false },
    other: { position: "top", size: 19, color: "#d6f0ff", boxed: false },
  },
  autoPauseDefault: false,
  popupPauses: true,
  clipPadding: 250,
  saveScreenshots: true,
  ankiUrl: "http://127.0.0.1:8765",
  ankiDeck: "Beyt",
  keymap: {},
};

let current: Settings = DEFAULTS;
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  return current;
}

export function subscribeSettings(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettings);
}

const persist = debounce((s: Settings) => void api.setAppSetting("settings", s), 300);

export function updateSettings(patch: Partial<Settings>): void {
  const prev = current;
  current = { ...current, ...patch };
  apply(current, prev);
  persist(current);
  for (const fn of listeners) fn();
}

/** Furthest a subtitle stack can sit from its edge, in % of height. */
export const MAX_MARGIN = 40;

/** A stack's distance from its edge, rounded to half a percent and kept on screen. */
export function clampMargin(percent: number): number {
  return Math.min(MAX_MARGIN, Math.max(0, Math.round(percent * 2) / 2));
}

/** The setting that places the stack at `position`. */
export function marginKey(position: Position): "topMargin" | "bottomMargin" {
  return position === "top" ? "topMargin" : "bottomMargin";
}

export const MIN_SUBTITLE_SIZE = 16;
export const MAX_SUBTITLE_SIZE = 64;

/**
 * Calculates an appropriate base subtitle font size (in reference 720p px)
 * for the current device so subtitles remain readable after `--sub-scale` is applied.
 */
export function computeDeviceSubtitleSize(): number {
  if (typeof window === "undefined") return 19;
  const screenW = window.screen?.width || window.innerWidth;
  const screenH = window.screen?.height || window.innerHeight;
  const shortest = Math.min(screenW, screenH);
  const longest = Math.max(screenW, screenH);
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;

  let size = 19;
  if ((isAndroid && shortest <= 600) || (coarse && shortest <= 600) || (shortest <= 480 && longest <= 960)) {
    size = 28;
  } else if ((isAndroid || coarse) && shortest <= 900) {
    size = 24;
  }
  return Math.min(MAX_SUBTITLE_SIZE, Math.max(MIN_SUBTITLE_SIZE, size));
}

function getDefaultSubtitleDefaults(size = computeDeviceSubtitleSize()): Settings["subtitleDefaults"] {
  return {
    fa: { ...DEFAULTS.subtitleDefaults.fa, size },
    en: { ...DEFAULTS.subtitleDefaults.en, size },
    other: { ...DEFAULTS.subtitleDefaults.other, size },
  };
}

export function getDefaultSettings(): Settings {
  return {
    ...structuredClone(DEFAULTS),
    subtitleDefaults: getDefaultSubtitleDefaults(),
  };
}

export function resetSettings(): void {
  updateSettings(getDefaultSettings());
}

/** Loads saved settings (merged over defaults, so new settings get their default). */
export function loadSettings(
  saved: Record<string, unknown>,
  overrides?: { theme?: Theme; locale?: Lang },
): Settings {
  const stored = (saved.settings ?? {}) as Partial<Settings>;
  // Settings from before this screen existed.
  if (saved.settings === undefined) {
    if (saved.uiLanguage === "en" || saved.uiLanguage === "fa") stored.uiLanguage = saved.uiLanguage;
    if (typeof saved.autoplayNext === "boolean") stored.autoplayNext = saved.autoplayNext;
  }
  const base = getDefaultSettings();
  current = {
    ...base,
    ...stored,
    subtitleDefaults: { ...base.subtitleDefaults, ...stored.subtitleDefaults },
  };
  if (overrides?.theme) current.theme = overrides.theme;
  if (overrides?.locale) current.uiLanguage = overrides.locale;
  apply(current, null);
  for (const fn of listeners) fn();
  return current;
}

function outlineShadow(px: number): string {
  if (px <= 0) return "none";
  const s = `${px}px`;
  return [
    `0 0 ${s} #000`,
    `0 0 ${s} #000`,
    `${s} 0 ${s} #000`,
    `-${s} 0 ${s} #000`,
    `0 ${s} ${s} #000`,
    `0 -${s} ${s} #000`,
  ].join(", ");
}

const WEB_FONT_URLS: Record<string, string> = {
  "Noto Naskh Arabic": "https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&display=swap",
  "Noto Sans Arabic": "https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700&display=swap",
  Sahel: "https://cdn.jsdelivr.net/npm/sahel-font@3.4.0/dist/font-face.css",
  Samim: "https://cdn.jsdelivr.net/npm/samim-font@4.0.5/dist/font-face.css",
  Shabnam: "https://cdn.jsdelivr.net/npm/shabnam-font@5.0.0/dist/font-face.css",
  Inter: "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap",
  "Noto Sans": "https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;700&display=swap",
  Roboto: "https://fonts.googleapis.com/css2?family=Roboto:wght@400;600;700&display=swap",
  "Open Sans": "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap",
  Ubuntu: "https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;700&display=swap",
  "Plus Jakarta Sans": "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap",
};

const loadedFonts = new Set<string>();

/** Injects a stylesheet for supported web fonts on demand when selected. */
function ensureFontLoaded(fontName: string): void {
  const key = fontName.trim();
  if (!key || loadedFonts.has(key) || typeof document === "undefined") return;
  const href = WEB_FONT_URLS[key];
  if (!href) return;
  loadedFonts.add(key);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.beytFont = key;
  document.head.appendChild(link);
}

/** Makes settings take effect; `prev` is null on first load (apply everything). */
function apply(s: Settings, prev: Settings | null): void {
  const root = document.documentElement.style;
  const faFont = s.fontPersian.trim().replace(/"/g, "");
  const enFont = s.fontLatin.trim().replace(/"/g, "");
  root.setProperty("--sub-font-persian", `${faFont ? `"${faFont}", ` : ""}"Vazirmatn", "Noto Naskh Arabic", sans-serif`);
  root.setProperty("--sub-font-latin", `${enFont ? `"${enFont}", ` : ""}"Inter", "Noto Sans", sans-serif`);
  root.setProperty("--sub-outline", outlineShadow(s.outline));
  root.setProperty("--sub-gap", `${s.trackGap}em`);
  root.setProperty("--sub-bottom", `${s.bottomMargin}%`);
  root.setProperty("--sub-top", `${s.topMargin}%`);

  if (!prev || prev.fontPersian !== s.fontPersian) ensureFontLoaded(s.fontPersian);
  if (!prev || prev.fontLatin !== s.fontLatin) ensureFontLoaded(s.fontLatin);

  if (!prev || prev.uiLanguage !== s.uiLanguage) {
    setFollowsApp(s.uiLanguage === null);
    setLang(s.uiLanguage ?? defaultLang());
  }
  if (!prev || prev.theme !== s.theme) setTheme(s.theme);
  if (!prev || prev.hwdec !== s.hwdec) void api.setMpvOption("hwdec", s.hwdec);
  if (!prev || prev.defaultSpeed !== s.defaultSpeed) void api.setMpvOption("speed", String(s.defaultSpeed));
  if (!prev || prev.defaultVolume !== s.defaultVolume) void api.setMpvOption("volume", String(s.defaultVolume));
}
