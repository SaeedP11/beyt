import { type StringKey, t } from "../i18n";

/** The colors subtitles are most often set in, light enough to read over video. */
const PRESETS: { value: string; name: StringKey }[] = [
  { value: "#ffffff", name: "colorWhite" },
  { value: "#d4d4d8", name: "colorGray" },
  { value: "#ffe9a8", name: "colorCream" },
  { value: "#ffeb3b", name: "colorYellow" },
  { value: "#d6f0ff", name: "colorIce" },
  { value: "#00e5ff", name: "colorCyan" },
  { value: "#69f0ae", name: "colorGreen" },
  { value: "#ffab40", name: "colorOrange" },
  { value: "#ff80ab", name: "colorPink" },
];

interface Props {
  value: string;
  onChange: (color: string) => void;
}

/** A grid of preset colors (five per row) to pick from, replacing a free-form color picker. */
export function ColorSwatches({ value, onChange }: Props) {
  const current = value.toLowerCase();
  return (
    <div role="radiogroup" aria-label={t("color")} className="grid w-fit min-w-0 grid-cols-5 gap-2">
      {PRESETS.map((preset) => {
        const selected = preset.value === current;
        return (
          <button
            key={preset.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={t(preset.name)}
            title={t(preset.name)}
            onClick={() => onChange(preset.value)}
            style={{ backgroundColor: preset.value }}
            className={`h-7 w-7 shrink-0 rounded-full border transition-shadow [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-accent ${
              selected ? "border-ink-900 ring-2 ring-accent" : "border-white/20 hover:ring-2 hover:ring-white/40"
            }`}
          />
        );
      })}
    </div>
  );
}
