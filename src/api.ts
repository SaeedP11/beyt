// The one place the UI talks to its backend. On the desktop and Android that
// is the Rust core (backend/tauri.ts); in a browser, or inside another app that
// embeds Beyt as a package, it is backend/web.ts. Both have the same shape.

import { tauriApi, tauriEvents } from "./backend/tauri";
import { webApi, webEvents } from "./backend/web";

export type { AnkiConfig, Brightness } from "./backend/shared";

/** Running on Beyt's own Tauri core (desktop or Android), not a plain browser. Another Tauri
 *  app that embeds Beyt as a package doesn't count: it lacks Beyt's commands, so Beyt uses the
 *  web backend there. The core sets the marker before the page loads (`core_marker`). */
export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window && "__BEYT_CORE__" in window;

/** Android's file pickers return content:// links, not paths, so there the
 *  library browses the phone's storage itself. */
export const isAndroid = isTauri && navigator.userAgent.includes("Android");

/** Whether the current OS and runtime support registering Beyt as the system's default video player. */
export const supportsDefaultPlayer =
  isTauri && typeof navigator !== "undefined" && (isAndroid || /Linux/i.test(navigator.userAgent));

export const api: typeof tauriApi = isTauri ? tauriApi : webApi;
export const events: typeof tauriEvents = isTauri ? tauriEvents : webEvents;
