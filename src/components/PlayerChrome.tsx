import { Button } from "primereact/button";
import type { MenuItem } from "primereact/menuitem";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { api, isAndroid } from "../api";
import { audioItems, audioMenuLabel } from "../audio";
import { engine } from "../backend/engine";
import * as clock from "../clock";
import { player, useHardKeyboard, useMediaQuery, usePlayback, usePlayer } from "../hooks";
import { t } from "../i18n";
import { keyParts, keysFor } from "../keymap";
import { ASPECTS, aspectLabel, SPEEDS, speedLabel } from "../player";
import { useSettings } from "../settings";
import type { PlayerFeatures } from "../types";
import { fmtTime, toast } from "../ui";
import { cx, useBeytUi } from "../uiConfig";
import { SeekBar } from "./SeekBar";
import { PopupMenu, type PopupMenuHandle } from "./SheetMenu";

/** Below this width the less used buttons move into the ⋯ menu. */
const NARROW = "(max-width: 767px)";

interface Props {
  visible: boolean;
  /** Every control but the lock button is shown disabled. */
  locked: boolean;
  features?: PlayerFeatures;
  onToggleLock: () => void;
  onBack: () => void;
  onToggleSubtitles: () => void;
  onInfo: () => void;
  onToggleTranscript: () => void;
  onHelp: () => void;
  onSettings: () => void;
  onCustomSpeed: () => void;
  /** The ⋯ menu opened or closed; the controls stay up while it's open. */
  onMenuVisibleChange: (visible: boolean) => void;
}

/** Title bar and control bar over the video; they fade out while watching. */
export function PlayerChrome({
  visible,
  locked,
  features,
  onToggleLock,
  onBack,
  onToggleSubtitles,
  onInfo,
  onToggleTranscript,
  onHelp,
  onSettings,
  onCustomSpeed,
  onMenuVisibleChange,
}: Props) {
  usePlayer();
  const p = usePlayback(8);
  const narrow = useMediaQuery(NARROW);
  const keyboard = useHardKeyboard();
  const { keymap } = useSettings();
  const lockKey = keysFor("lock", keymap)[0];
  const audioKey = keysFor("cycleAudio", keymap)[0];
  const lockLabel = locked ? t("unlock") : t("lock");
  const more = useRef<PopupMenuHandle>(null);
  /** The ⋯ button, which the aspect menu opens from on narrow screens. */
  const moreButton = useRef<EventTarget | null>(null);
  const aspectMenu = useRef<PopupMenuHandle>(null);
  const audioMenu = useRef<PopupMenuHandle>(null);
  const speedMenu = useRef<PopupMenuHandle>(null);
  const qualityMenu = useRef<PopupMenuHandle>(null);
  const quality = useSyncExternalStore(
    (cb) => engine.onQuality(cb),
    () => engine.getQuality(),
    () => engine.getQuality(),
  );
  const showQuality = features?.quality !== false && quality.levels.length > 1;
  const activeQualityLabel =
    quality.activeLevel >= 0
      ? quality.levels.find((l) => l.index === quality.activeLevel)?.label
      : undefined;
  const currentQualityLabel =
    quality.currentLevel === -1
      ? activeQualityLabel
        ? `${t("qualityAuto")} (${activeQualityLabel})`
        : t("qualityAuto")
      : (quality.levels.find((l) => l.index === quality.currentLevel)?.label ?? t("qualityAuto"));
  // Widening the window unmounts the menu without an onHide.
  useEffect(() => {
    if (!narrow) onMenuVisibleChange(false);
  }, [narrow, onMenuVisibleChange]);
  const moreItems: MenuItem[] = [
    ...(features?.fileInfo !== false ? [{ label: t("fileInfo"), icon: "pi pi-info-circle", command: onInfo }] : []),
    ...(keyboard && features?.shortcuts !== false ? [{ label: t("shortcutsTitle"), icon: "pi pi-question-circle", command: onHelp }] : []),
    ...(features?.settings !== false ? [{ label: t("settings"), icon: "pi pi-cog", command: onSettings }] : []),
    ...(showQuality
      ? [
          {
            label: `${t("quality")}: ${currentQualityLabel}`,
            icon: "pi pi-sliders-h",
            command: () => setTimeout(() => qualityMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    ...(features?.speed !== false
      ? [
          {
            label: `${t("speed")}: ${speedLabel(p.speed)}`,
            icon: "pi pi-gauge",
            command: () => setTimeout(() => speedMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    ...(features?.audioTracks !== false
      ? [
          {
            label: audioMenuLabel(),
            icon: "pi pi-headphones",
            command: () => setTimeout(() => audioMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    ...(features?.aspectRatio !== false
      ? [
          {
            label: `${t("aspect")}: ${aspectLabel(player.aspect)}`,
            icon: "pi pi-expand",
            command: () => setTimeout(() => aspectMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    // Phone apps already fill the screen.
    ...(!isAndroid && features?.fullscreen !== false
      ? [{ label: t("fullscreen"), icon: "pi pi-window-maximize", command: () => void api.toggleFullscreen() }]
      : []),
  ];
  const qualityMenuItems: MenuItem[] = [
    {
      label: activeQualityLabel ? `${t("qualityAuto")} (${activeQualityLabel})` : t("qualityAuto"),
      icon: quality.currentLevel === -1 ? "pi pi-check" : "pi pi-fw",
      command: () => engine.setQuality(-1),
    },
    ...[...quality.levels]
      .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate)
      .map((lvl) => ({
        label: lvl.label,
        icon: quality.currentLevel === lvl.index ? "pi pi-check" : "pi pi-fw",
        command: () => engine.setQuality(lvl.index),
      })),
  ];
  const speedMenuItems: MenuItem[] = [
    ...SPEEDS.map((n) => ({
      label: n === 1 ? `1× (${t("speedNormal")})` : `${n}×`,
      icon: Math.abs(n - p.speed) < 0.01 ? "pi pi-check" : "pi pi-fw",
      command: () => {
        void api.setMpvOption("speed", String(n)).then(() => toast(t("speedToast", { n: n === 1 ? "1.0" : n })));
      },
    })),
    { separator: true },
    {
      label: `${t("customSpeed")}...`,
      icon: !SPEEDS.some((n) => Math.abs(n - p.speed) < 0.01) ? "pi pi-check" : "pi pi-sliders-h",
      command: () => setTimeout(onCustomSpeed),
    },
  ];
  const aspectItems: MenuItem[] = [
    {
      label: t("aspect"),
      items: ASPECTS.map((a) => ({
        label: aspectLabel(a),
        icon: a === player.aspect ? "pi pi-check" : "pi pi-fw",
        command: () => player.setAspect(a),
      })),
    },
  ];
  const audio = audioItems((label, icon, command, disabled) => ({ label, icon: icon ?? "pi pi-fw", command, disabled }));
  const audioMenuItems: MenuItem[] = [
    ...(audio.tracks.length ? [{ label: t("audioTrack"), items: audio.tracks }, { separator: true }] : []),
    ...audio.actions,
  ];
  const { classNames } = useBeytUi();
  const [dragging, setDragging] = useState<number | null>(null);
  const time = dragging ?? p.time;
  const duration = Math.max(p.duration, 0.1);
  const fade = `transition-opacity duration-300 ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`;
  // Smaller buttons on phones, so the whole bar fits a 320px-wide screen.
  const btnBase = cx("beyt-control-btn", classNames.controlButton);
  const size = cx(btnBase, narrow ? "size-10" : "");
  const plain = cx(size, "text-white");
  // Locked controls stay in view, dimmed, so it's clear why they don't respond.
  const disabled = `transition-opacity duration-200 ${locked ? "opacity-35" : ""}`;

  const seek = (to: number) => {
    clock.jump(to);
    void api.seekAbsolute(to);
  };

  return (
    <>
      <div
        className={cx("beyt-top-bar dark absolute inset-x-0 top-0 flex items-center gap-2 px-2 pb-10 pt-2 sm:gap-3 sm:px-4 sm:pt-3", fade, classNames.topBar)}
        style={{ backgroundImage: "var(--beyt-chrome-top-bg)" }}
      >
        <div inert={locked} className={`flex min-w-0 flex-1 items-center gap-2 sm:gap-3 ${disabled}`}>
          {features?.backButton !== false && (
            <Button
              icon="pi pi-arrow-left rtl:rotate-180"
              rounded
              text
              severity="secondary"
              aria-label={t("back")}
              tooltip={t("back")}
              tooltipOptions={{ position: "bottom" }}
              onClick={onBack}
              className={cx("shrink-0 text-white", btnBase)}
            />
          )}
          {features?.title !== false && (
            <h1 className={cx("beyt-top-title min-w-0 truncate text-base font-semibold drop-shadow sm:text-lg", classNames.topTitle)} dir="auto">
              {player.media?.title}
            </h1>
          )}
        </div>
        {isAndroid && features?.lock !== false && (
          <Button
            icon={locked ? "pi pi-lock" : "pi pi-lock-open"}
            rounded
            text={!locked}
            aria-label={lockLabel}
            aria-pressed={locked}
            tooltip={keyboard && lockKey ? `${lockLabel} (${keyParts(lockKey).join("+")})` : lockLabel}
            tooltipOptions={{ position: "bottom" }}
            onClick={onToggleLock}
            className={`shrink-0 ${locked ? "" : "text-white"}`}
          />
        )}
      </div>

      <div
        inert={locked}
        className={cx("beyt-bottom-bar dark absolute inset-x-0 bottom-0 px-2 pb-2 pt-12 sm:px-5 sm:pb-3", fade, classNames.bottomBar)}
        style={{ backgroundImage: "var(--beyt-chrome-bottom-bg)" }}
      >
        <div className={disabled}>
          {features?.seekBar !== false && (
            <div dir="ltr" className="px-2 sm:px-1">
              <SeekBar time={time} duration={duration} onScrub={setDragging} onSeek={seek} />
            </div>
          )}
          <div className="mt-2 flex items-center gap-0.5 sm:mt-3 sm:gap-1">
            {features?.playPause !== false && (
              <Button
                icon={p.paused ? "pi pi-play" : "pi pi-pause"}
                rounded
                text
                aria-label={p.paused ? t("play") : t("pause")}
                onClick={() => void api.togglePause()}
                className={plain}
              />
            )}
            {features?.time !== false && (
              <span className={cx("beyt-time-label ms-1 min-w-0 truncate whitespace-nowrap text-sm tabular-nums text-zinc-200 sm:ms-2", classNames.timeLabel)} dir="ltr">
                {fmtTime(time)} <span className="text-zinc-500">/ {fmtTime(p.duration)}</span>
              </span>
            )}
            <div className="flex-1" />
            {/* Both work on the selected subtitle track's lines. */}
            {player.selectedView() && (
              <>
                {features?.autoPause !== false && (
                  <Button
                    icon="pi pi-stopwatch"
                    rounded
                    text={!player.autoPause}
                    aria-label={t("autoPause")}
                    aria-pressed={player.autoPause}
                    tooltip={`${t("autoPause")} (P)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={() => player.toggleAutoPause()}
                    className={player.autoPause ? size : plain}
                  />
                )}
                {features?.transcript !== false && (
                  <Button
                    icon="pi pi-align-left"
                    rounded
                    text
                    aria-label={t("transcript")}
                    tooltip={`${t("transcript")} (R)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onToggleTranscript}
                    className={plain}
                  />
                )}
              </>
            )}
            {features?.subtitles !== false && (
              <Button
                icon="pi pi-comments"
                rounded
                text
                aria-label={t("tracks")}
                tooltip={`${t("tracks")} (L)`}
                tooltipOptions={{ position: "top" }}
                onClick={onToggleSubtitles}
                className={plain}
              />
            )}
            {narrow ? (
              moreItems.length > 0 && (
                <>
                  <Button
                    icon="pi pi-ellipsis-v"
                    rounded
                    text
                    aria-label={t("moreActions")}
                    aria-haspopup="menu"
                    tooltip={t("moreActions")}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => {
                      moreButton.current = e.currentTarget;
                      more.current?.toggle(e);
                    }}
                    className={plain}
                  />
                  <PopupMenu
                    ref={more}
                    model={moreItems}
                    onShow={() => onMenuVisibleChange(true)}
                    onHide={() => onMenuVisibleChange(false)}
                  />
                </>
              )
            ) : (
              <>
                {features?.fileInfo !== false && (
                  <Button
                    icon="pi pi-info-circle"
                    rounded
                    text
                    aria-label={t("fileInfo")}
                    tooltip={`${t("fileInfo")} (I)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onInfo}
                    className={plain}
                  />
                )}
                {keyboard && features?.shortcuts !== false && (
                  <Button
                    icon="pi pi-question-circle"
                    rounded
                    text
                    aria-label={t("shortcutsTitle")}
                    tooltip={`${t("shortcutsTitle")} (?)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onHelp}
                    className={plain}
                  />
                )}
                {features?.settings !== false && (
                  <Button
                    icon="pi pi-cog"
                    rounded
                    text
                    aria-label={t("settings")}
                    tooltip={`${t("settings")} (,)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onSettings}
                    className={plain}
                  />
                )}
                {showQuality && (
                  <Button
                    icon="pi pi-sliders-h"
                    rounded
                    text={quality.currentLevel === -1}
                    aria-label={t("quality")}
                    aria-haspopup="menu"
                    tooltip={`${t("quality")}: ${currentQualityLabel}`}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => qualityMenu.current?.toggle(e)}
                    className={quality.currentLevel !== -1 ? size : plain}
                  />
                )}
                {features?.speed !== false && (
                  <Button
                    icon="pi pi-gauge"
                    rounded
                    text={Math.abs(p.speed - 1) < 0.01}
                    aria-label={t("speed")}
                    aria-haspopup="menu"
                    tooltip={`${t("speed")}: ${speedLabel(p.speed)}`}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => speedMenu.current?.toggle(e)}
                    className={Math.abs(p.speed - 1) >= 0.01 ? size : plain}
                  />
                )}
                {features?.audioTracks !== false && (
                  <Button
                    icon="pi pi-headphones"
                    rounded
                    text
                    aria-label={t("audioTrack")}
                    aria-haspopup="menu"
                    tooltip={audioKey ? `${t("audioTrack")} (${keyParts(audioKey).join("+")})` : t("audioTrack")}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => audioMenu.current?.toggle(e)}
                    className={plain}
                  />
                )}
                {features?.aspectRatio !== false && (
                  <Button
                    icon="pi pi-expand"
                    rounded
                    text
                    aria-label={t("aspect")}
                    aria-haspopup="menu"
                    tooltip={`${t("aspect")} (Z)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => aspectMenu.current?.toggle(e)}
                    className={plain}
                  />
                )}
                {/* Phone apps already fill the screen. */}
                {!isAndroid && features?.fullscreen !== false && (
                  <Button
                    icon="pi pi-window-maximize"
                    rounded
                    text
                    aria-label={t("fullscreen")}
                    tooltip={`${t("fullscreen")} (F)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={() => void api.toggleFullscreen()}
                    className={plain}
                  />
                )}
              </>
            )}
            <PopupMenu
              ref={qualityMenu}
              model={qualityMenuItems}
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
            <PopupMenu
              ref={speedMenu}
              model={speedMenuItems}
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
            <PopupMenu
              ref={audioMenu}
              model={audioMenuItems}
              className="max-w-[min(24rem,92vw)]"
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
            <PopupMenu
              ref={aspectMenu}
              model={aspectItems}
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
          </div>
        </div>
      </div>
    </>
  );
}
