import { t } from "../i18n";
import type { Position } from "../types";

interface PositionSelectorProps {
  value: Position;
  onChange: (position: Position) => void;
  size?: "sm" | "md";
}

const OPTIONS: readonly Position[] = ["bottom", "top"];

/** Visual segmented control for subtitle vertical placement (bottom vs top). */
export function PositionSelector({ value, onChange, size = "md" }: PositionSelectorProps) {
  const padding = size === "sm" ? "px-2.5 py-1 text-xs gap-1.5" : "px-3 py-1.5 text-sm gap-2";

  return (
    <div
      role="radiogroup"
      aria-label={t("position")}
      className="inline-grid grid-cols-2 gap-0.5 rounded-lg border border-ink-700 bg-ink-900/90 p-0.5"
    >
      {OPTIONS.map((pos) => {
        const active = value === pos;
        return (
          <button
            key={pos}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(pos)}
            className={`inline-flex cursor-pointer select-none items-center justify-center rounded-md font-medium transition-colors duration-150 ${padding} ${
              active
                ? "bg-accent/15 text-accent ring-1 ring-accent/50"
                : "text-zinc-400 hover:bg-ink-800/70 hover:text-zinc-200"
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 12"
              className={size === "sm" ? "h-3 w-4 shrink-0" : "h-3.5 w-[1.15rem] shrink-0"}
            >
              <rect
                x="1"
                y="1"
                width="14"
                height="10"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                opacity={active ? 0.85 : 0.5}
              />
              <rect
                x="3.5"
                y={pos === "top" ? "3" : "7"}
                width="9"
                height="2"
                rx="1"
                fill="currentColor"
              />
            </svg>
            <span>{t(pos)}</span>
          </button>
        );
      })}
    </div>
  );
}
