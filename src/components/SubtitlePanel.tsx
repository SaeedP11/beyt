import { pickSubtitles } from "../platform";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { InputNumber } from "primereact/inputnumber";
import { InputSwitch } from "primereact/inputswitch";
import { SelectButton } from "primereact/selectbutton";
import { Sidebar } from "primereact/sidebar";
import { Slider } from "primereact/slider";
import { Tag } from "primereact/tag";
import { useState } from "react";

import { isAndroid } from "../api";
import { isFeatureDisabled, isFeatureVisible } from "../features";
import { usePlayer } from "../hooks";
import { t } from "../i18n";
import { usePanelMotion } from "../motion";
import { useSheetEdge } from "../sheet";
import type { TrackView } from "../overlay";
import { trackLabel } from "../player";
import type { Mode, TrackStyle } from "../types";
import { toast } from "../ui";
import { useBeytUi } from "../uiConfig";
import { ColorSwatches } from "./ColorSwatches";
import { MatchDialog } from "./MatchDialog";
import { PositionSelector } from "./PositionSelector";
import { SubtitleBrowser } from "./SubtitleBrowser";

/** Where shared storage starts on Android, for a video with no folder. */
const ANDROID_STORAGE = "/storage/emulated/0";

interface Props {
  visible: boolean;
  rtl: boolean;
  onHide: () => void;
}

export function SubtitlePanel({ visible, rtl, onHide }: Props) {
  const isSheet = useSheetEdge() !== null;
  const motion = usePanelMotion(rtl ? "left" : "right");
  const player = usePlayer();
  const { features } = useBeytUi();
  // A live room's subtitles come from the room, not from files.
  const live = !!player.media?.live;
  const showAdd = isFeatureVisible(features, "addSubtitle") && !live;
  const disableAdd = isFeatureDisabled(features, "addSubtitle");
  const showMatch = isFeatureVisible(features, "matchSubtitle") && !live;
  const disableMatch = isFeatureDisabled(features, "matchSubtitle");
  const [matching, setMatching] = useState<string[]>([]);
  /** Android: which kind of pick the storage browser is open for. */
  const [browsing, setBrowsing] = useState<"add" | "match" | null>(null);

  const add = async (path: string) => {
    try {
      await player.addSubtitle(path);
    } catch (e) {
      toast(String(e), 5000);
    }
  };

  // Several files: rank them against the soundtrack.
  const findMatch = async () => {
    if (isAndroid) return setBrowsing("match");
    const picked = await pickSubtitles(true, t("tracks"), player.media?.folder);
    if (picked.length) setMatching(picked);
  };

  const addFile = async () => {
    if (isAndroid) return setBrowsing("add");
    const [path] = await pickSubtitles(false, t("tracks"), player.media?.folder);
    if (path) await add(path);
  };

  const onBrowsed = (paths: string[]) => {
    const kind = browsing;
    setBrowsing(null);
    if (kind === "match") setMatching(paths);
    else if (paths[0]) void add(paths[0]);
  };

  return (
    <>
      <Sidebar
        visible={visible}
        onHide={onHide}
        modal={isSheet}
        {...motion}
        className={isSheet ? "panel" : "panel beyt-panel-subtitles"}
        header={<h2 className="min-w-0 truncate text-lg font-semibold">{t("tracks")}</h2>}
      >
        <div className="flex flex-col gap-3">
          {player.views.length === 0 && <p className="py-6 text-center text-zinc-400">{live ? t("liveSubsEmpty") : t("noTracks")}</p>}
          {player.views.map((view) => (
            <TrackCard
              key={view.track.id}
              view={view}
              canRemove={showAdd}
              removeDisabled={disableAdd}
              onChange={(patch) => player.updateStyle(view, patch)}
              onRemove={() => player.removeSubtitle(view).catch((e) => toast(String(e), 5000))}
            />
          ))}
          {showAdd && (
            <Button
              icon="pi pi-plus"
              label={t("addSubtitle")}
              outlined
              disabled={disableAdd}
              className="mt-2 w-full"
              onClick={() => void addFile()}
            />
          )}
          {showMatch && (
            <Button
              icon="pi pi-sort-amount-down"
              label={t("findBestMatch")}
              text
              disabled={disableMatch}
              className="w-full"
              onClick={() => void findMatch()}
            />
          )}
        </div>
      </Sidebar>
      <MatchDialog files={matching} onHide={() => setMatching([])} />
      {isAndroid && (
        <SubtitleBrowser
          start={browsing && (player.media?.folder ?? ANDROID_STORAGE)}
          multiple={browsing === "match"}
          onPick={onBrowsed}
          onHide={() => setBrowsing(null)}
        />
      )}
    </>
  );
}

interface TrackCardProps {
  view: TrackView;
  canRemove: boolean;
  removeDisabled: boolean;
  onChange: (patch: Partial<TrackStyle>) => void;
  onRemove: () => void;
}

function TrackCard({ view, canRemove, removeDisabled, onChange, onRemove }: TrackCardProps) {
  const { track, style } = view;
  const editable = style.enabled && view.isText;

  return (
    <div
      className={`rounded-xl border p-3 transition ${
        style.enabled ? "border-accent/40 bg-ink-850" : "border-ink-700 bg-ink-900/60"
      }`}
    >
      <div className="flex items-start gap-1">
        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3" title={track.error ?? undefined}>
          <InputSwitch
            checked={style.enabled}
            disabled={track.status === "failed"}
            onChange={(e) => onChange({ enabled: !!e.value })}
            className="mt-0.5 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold" dir="auto">
              {trackLabel(track)}
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {track.source.kind === "embedded" && <Tag value={t("embedded")} severity="secondary" />}
              {track.source.kind === "live" && <Tag value={t("liveTag")} severity="danger" icon="pi pi-circle-fill text-[0.5rem]" />}
              {track.source.kind === "embedded" && track.source.forced && <Tag value={t("forced")} severity="warning" />}
              {track.status === "loading" && <Tag value={t("loading")} severity="info" icon="pi pi-spin pi-spinner" />}
              {track.status === "image" && <Tag value={t("imageTrack")} severity="secondary" />}
              {track.status === "failed" && <Tag value={t("failed")} severity="danger" />}
            </div>
          </div>
        </label>
        {canRemove && track.added && (
          <Button
            icon="pi pi-trash"
            rounded
            text
            severity="danger"
            disabled={removeDisabled}
            aria-label={t("removeSubtitle")}
            tooltip={t("removeSubtitle")}
            tooltipOptions={{ position: "bottom" }}
            className="-me-2 -mt-2 shrink-0"
            onClick={onRemove}
          />
        )}
      </div>

      {editable && (
        <div className="mt-4 grid grid-cols-[minmax(4.75rem,6rem)_1fr] items-center gap-x-3 gap-y-3 text-sm">
          <span className="text-zinc-400">{t("position")}</span>
          <PositionSelector value={style.position} onChange={(position) => onChange({ position })} />

          <span className="text-zinc-400">{t("mode")}</span>
          <SelectButton
            value={style.mode}
            options={(["show", "blur", "hide"] as Mode[]).map((v) => ({ label: t(v), value: v }))}
            onChange={(e) => e.value && onChange({ mode: e.value as Mode })}
            allowEmpty={false}
            className="min-w-0"
            pt={{
              root: { className: "flex w-full" },
              button: { className: "flex-1 justify-center py-1.5 px-2 text-xs sm:text-sm" },
            }}
          />

          <span className="text-zinc-400">{t("size")}</span>
          <div className="flex min-w-0 items-center gap-3" dir="ltr">
            <Slider
              value={style.size}
              min={16}
              max={64}
              onChange={(e) => onChange({ size: e.value as number })}
              className="flex-1"
            />
            <span className="w-7 shrink-0 text-end tabular-nums text-zinc-400">{style.size}</span>
          </div>

          <span className="text-zinc-400">{t("color")}</span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <ColorSwatches value={style.color} onChange={(color) => onChange({ color })} />
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox checked={style.boxed} onChange={(e) => onChange({ boxed: !!e.checked })} />
              <span>{t("boxed")}</span>
            </label>
          </div>

          <span className="text-zinc-400">{t("offset")}</span>
          <div className="min-w-0" dir="ltr">
            <InputNumber
              value={style.offset}
              onValueChange={(e) => onChange({ offset: Math.round((e.value ?? 0) * 10) / 10 })}
              showButtons
              buttonLayout="horizontal"
              step={0.1}
              minFractionDigits={1}
              maxFractionDigits={1}
              suffix=" s"
              decrementButtonIcon="pi pi-minus"
              incrementButtonIcon="pi pi-plus"
              className="max-w-full"
              inputClassName="w-16 sm:w-20 text-center"
            />
          </div>
        </div>
      )}
    </div>
  );
}
