import { useRef, useState } from "react";

import type { BufferedRange } from "../types";
import { fmtTime } from "../ui";
import { cx, useBeytUi } from "../uiConfig";

interface Props {
  time: number;
  duration: number;
  buffered?: BufferedRange[];
  disabled?: boolean;
  /** The time under the pointer while scrubbing, or null once released. */
  onScrub: (to: number | null) => void;
  onSeek: (to: number) => void;
}

/**
 * The timeline. A press anywhere in its tall hit area seeks there, and holding
 * scrubs; pointer capture keeps the drag alive when the pointer leaves the bar.
 * Hovering shows the time under the pointer.
 */
export function SeekBar({ time, duration, buffered, disabled = false, onScrub, onSeek }: Props) {
  const { classNames } = useBeytUi();
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  const fraction = (clientX: number) => {
    const rect = ref.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };
  const at = (clientX: number) => fraction(clientX) * duration;

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubbing(true);
    onScrub(at(e.clientX));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (disabled) return;
    setHover(fraction(e.clientX));
    if (scrubbing) onScrub(at(e.clientX));
  };
  const finish = (e: React.PointerEvent, commit: boolean) => {
    if (!scrubbing) return;
    setScrubbing(false);
    onScrub(null);
    if (commit) onSeek(at(e.clientX));
  };

  const played = duration > 0 ? Math.min(1, time / duration) : 0;
  const active = scrubbing || hover !== null;

  return (
    <div
      ref={ref}
      dir="ltr"
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={fmtTime(time)}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      className={cx(
        "beyt-seekbar group relative flex h-5 touch-none items-center",
        disabled ? "pointer-events-none cursor-default opacity-50" : "cursor-pointer",
        classNames.seekBar,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, true)}
      onPointerCancel={(e) => finish(e, false)}
      onPointerLeave={() => setHover(null)}
    >
      <div
        className={cx(
          "beyt-seekbar-track relative w-full rounded-full transition-[height] duration-150",
          active ? "h-1.5" : "h-1",
          classNames.seekTrack,
        )}
        style={{ backgroundColor: "var(--beyt-seek-track)" }}
      >
        {duration > 0 &&
          buffered?.map((range, idx) => {
            const startPct = Math.max(0, Math.min(100, (range.start / duration) * 100));
            const endPct = Math.max(startPct, Math.min(100, (range.end / duration) * 100));
            const widthPct = endPct - startPct;
            if (widthPct <= 0) return null;
            return (
              <div
                key={`${idx}-${range.start}`}
                className={cx(
                  "beyt-seekbar-buffered pointer-events-none absolute inset-y-0 rounded-full",
                  classNames.seekBuffered,
                )}
                style={{
                  left: `${startPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: "var(--beyt-seek-buffered)",
                }}
              />
            );
          })}
        {hover !== null && !scrubbing && (
          <div
            className={cx("beyt-seekbar-hover absolute inset-y-0 left-0 rounded-full", classNames.seekHover)}
            style={{ width: `${hover * 100}%`, backgroundColor: "var(--beyt-seek-hover)" }}
          />
        )}
        <div
          className={cx("beyt-seekbar-fill absolute inset-y-0 left-0 rounded-full", classNames.seekFill)}
          style={{ width: `${played * 100}%`, backgroundColor: "var(--beyt-seek-fill)" }}
        />
        <div
          className={cx(
            "beyt-seekbar-thumb absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow transition-transform duration-150",
            active ? "scale-100" : "scale-0",
            classNames.seekThumb,
          )}
          style={{ left: `${played * 100}%`, backgroundColor: "var(--beyt-seek-thumb)" }}
        />
      </div>
      {hover !== null && (
        <div
          className={cx(
            "beyt-seekbar-tooltip pointer-events-none absolute bottom-full mb-1.5 -translate-x-1/2 rounded px-1.5 py-0.5 text-xs tabular-nums text-white",
            classNames.seekTooltip,
          )}
          style={{ left: `${(scrubbing ? played : hover) * 100}%`, backgroundColor: "var(--beyt-seek-tooltip-bg)" }}
        >
          {fmtTime((scrubbing ? played : hover) * duration)}
        </div>
      )}
    </div>
  );
}
