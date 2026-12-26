// How fast this device's connection is, so automatic quality can open a stream
// at a quality that fits instead of at the same guess every time. The speed
// measured while a stream plays is kept in this browser only (another device is
// on another connection), separately for Wi-Fi and mobile data where the
// browser tells them apart.

const KEY = "beyt:network-speed";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Part of a measured speed that a quality may use. hls.js asks for the same
 *  margin before it moves up, so the opening quality is one it would stay on. */
const USABLE_SHARE = 0.7;

/** Chrome never reports more than this (Mbps) and also reports it when it does
 *  not know, so it says nothing about the real speed. */
const DOWNLINK_CEILING = 10;

interface NetworkInformation extends EventTarget {
  type?: string;
  downlink?: number;
}

type Speeds = Record<string, { bps: number; at: number }>;

const connection = (): NetworkInformation | undefined =>
  typeof navigator === "undefined" ? undefined : (navigator as { connection?: NetworkInformation }).connection;

const connectionType = (): string => connection()?.type ?? "unknown";

function readSpeeds(): Speeds {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Speeds | null) ?? {};
  } catch {
    return {};
  }
}

/** The speed to expect in bits per second, or null when nothing is known. */
export function expectedSpeed(): number | null {
  const saved = readSpeeds()[connectionType()];
  if (saved && saved.bps > 0 && Date.now() - saved.at < MAX_AGE_MS) return saved.bps;
  const downlink = connection()?.downlink ?? 0;
  return downlink > 0 && downlink < DOWNLINK_CEILING ? downlink * 1_000_000 : null;
}

export function rememberSpeed(bps: number): void {
  if (!Number.isFinite(bps) || bps <= 0) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readSpeeds(), [connectionType()]: { bps: Math.round(bps), at: Date.now() } }));
  } catch {
    // Storage is full or blocked: the next stream opens at the default quality.
  }
}

/** Calls `fn` when the device moves to another kind of network (Wi-Fi to mobile data). */
export function onNetworkChange(fn: () => void): () => void {
  const c = connection();
  if (!c?.addEventListener) return () => {};
  let type = connectionType();
  // The event also fires for every small change of the browser's own estimate.
  const changed = () => {
    const next = connectionType();
    if (next === type || next === "none") return;
    type = next;
    fn();
  };
  c.addEventListener("change", changed);
  return () => c.removeEventListener("change", changed);
}

/** The best quality that plays without waiting at this speed, else the lightest one. */
export function levelForSpeed(bitrates: number[], bps: number): number {
  const fitting = bitrates.filter((bitrate) => bitrate <= bps * USABLE_SHARE);
  return bitrates.indexOf(fitting.length ? Math.max(...fitting) : Math.min(...bitrates));
}
