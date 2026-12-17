import { Button } from "primereact/button";
import type { MenuItem } from "primereact/menuitem";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { api, isAndroid } from "../api";
import { audioItems, audioMenuLabel } from "../audio";
import { engine } from "../backend/engine";
import * as clock from "../clock";
import { isFeatureDisabled, isFeatureEnabled, isFeatureVisible } from "../features";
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
  const showQuality = isFeatureVisible(features, "quality") && quality.levels.length > 1;
  const disableQuality = isFeatureDisabled(features, "quality");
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
  const audio = audioItems((label, icon, command, disabled) => ({ label, icon: icon ?? "pi pi-fw", command, disabled }), features);
  const showAudio = isFeatureVisible(features, "audioTracks") && (audio.tracks.length > 0 || audio.actions.length > 0);
  const audioMenuItems: MenuItem[] = [
    ...(audio.tracks.length ? [{ label: t("audioTrack"), items: audio.tracks }, ...(audio.actions.length ? [{ separator: true }] : [])] : []),
    ...audio.actions,
  ];
  const moreItems: MenuItem[] = [
    ...(isFeatureVisible(features, "fileInfo")
      ? [{ label: t("fileInfo"), icon: "pi pi-info-circle", disabled: isFeatureDisabled(features, "fileInfo"), command: onInfo }]
      : []),
    ...(keyboard && isFeatureVisible(features, "shortcuts")
      ? [{ label: t("shortcutsTitle"), icon: "pi pi-question-circle", disabled: isFeatureDisabled(features, "shortcuts"), command: onHelp }]
      : []),
    ...(isFeatureVisible(features, "settings")
      ? [{ label: t("settings"), icon: "pi pi-cog", disabled: isFeatureDisabled(features, "settings"), command: onSettings }]
      : []),
    ...(showQuality
      ? [
          {
            label: `${t("quality")}: ${currentQualityLabel}`,
            icon: "pi pi-sliders-h",
            disabled: disableQuality,
            command: () => setTimeout(() => qualityMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    ...(isFeatureVisible(features, "speed") && !p.live
      ? [
          {
            label: `${t("speed")}: ${speedLabel(p.speed)}`,
            icon: "pi pi-gauge",
            disabled: isFeatureDisabled(features, "speed"),
            command: () => setTimeout(() => speedMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    ...(showAudio
      ? [
          {
            label: audioMenuLabel(),
            icon: "pi pi-headphones",
            disabled: isFeatureDisabled(features, "audioTracks"),
            command: () => setTimeout(() => audioMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    ...(isFeatureVisible(features, "aspectRatio")
      ? [
          {
            label: `${t("aspect")}: ${aspectLabel(player.aspect)}`,
            icon: "pi pi-expand",
            disabled: isFeatureDisabled(features, "aspectRatio"),
            command: () => setTimeout(() => aspectMenu.current?.show({ currentTarget: moreButton.current } as never)),
          },
        ]
      : []),
    // Phone apps already fill the screen.
    ...(!isAndroid && isFeatureVisible(features, "fullscreen")
      ? [
          {
            label: t("fullscreen"),
            icon: "pi pi-window-maximize",
            disabled: isFeatureDisabled(features, "fullscreen"),
            command: () => {
              if (isFeatureEnabled(features, "fullscreen")) void api.toggleFullscreen();
            },
          },
        ]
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
          {isFeatureVisible(features, "backButton") && (
            <Button
              icon="pi pi-arrow-left rtl:rotate-180"
              rounded
              text
              severity="secondary"
              disabled={isFeatureDisabled(features, "backButton")}
              aria-label={t("back")}
              tooltip={t("back")}
              tooltipOptions={{ position: "bottom" }}
              onClick={onBack}
              className={cx("shrink-0 text-white", btnBase)}
            />
          )}
          {isFeatureVisible(features, "title") && (
            <h1
              className={cx(
                "beyt-top-title min-w-0 truncate text-base font-semibold drop-shadow sm:text-lg",
                isFeatureDisabled(features, "title") && "opacity-50",
                classNames.topTitle,
              )}
              dir="auto"
            >
              {player.media?.title}
            </h1>
          )}
        </div>
        {isAndroid && isFeatureVisible(features, "lock") && (
          <Button
            icon={locked ? "pi pi-lock" : "pi pi-lock-open"}
            rounded
            text={!locked}
            disabled={isFeatureDisabled(features, "lock")}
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
          {isFeatureVisible(features, "seekBar") && !p.live && (
            <div dir="ltr" className="px-2 sm:px-1">
              <SeekBar
                time={time}
                duration={duration}
                buffered={p.buffered}
                disabled={isFeatureDisabled(features, "seekBar")}
                onScrub={setDragging}
                onSeek={seek}
              />
            </div>
          )}
          <div className="mt-2 flex items-center gap-0.5 sm:mt-3 sm:gap-1">
            {isFeatureVisible(features, "playPause") && (
              <Button
                icon={p.paused ? "pi pi-play" : "pi pi-pause"}
                rounded
                text
                disabled={isFeatureDisabled(features, "playPause")}
                aria-label={p.paused ? t("play") : t("pause")}
                onClick={() => {
                  if (isFeatureEnabled(features, "playPause")) void api.togglePause();
                }}
                className={plain}
              />
            )}
            {p.live && <LiveBadge paused={p.paused} />}
            {isFeatureVisible(features, "time") && !p.live && (
              <span
                className={cx(
                  "beyt-time-label ms-1 min-w-0 truncate whitespace-nowrap text-sm tabular-nums text-zinc-200 sm:ms-2",
                  isFeatureDisabled(features, "time") && "opacity-50",
                  classNames.timeLabel,
                )}
                dir="ltr"
              >
                {fmtTime(time)} <span className="text-zinc-500">/ {fmtTime(p.duration)}</span>
              </span>
            )}
            <div className="flex-1" />
            {/* Both work on the selected subtitle track's lines. */}
            {player.selectedView() && (
              <>
                {isFeatureVisible(features, "autoPause") && !p.live && (
                  <Button
                    icon="pi pi-stopwatch"
                    rounded
                    text={!player.autoPause}
                    disabled={isFeatureDisabled(features, "autoPause")}
                    aria-label={t("autoPause")}
                    aria-pressed={player.autoPause}
                    tooltip={`${t("autoPause")} (P)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={() => {
                      if (isFeatureEnabled(features, "autoPause")) player.toggleAutoPause();
                    }}
                    className={player.autoPause ? size : plain}
                  />
                )}
                {isFeatureVisible(features, "transcript") && (
                  <Button
                    icon="pi pi-align-left"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "transcript")}
                    aria-label={t("transcript")}
                    tooltip={`${t("transcript")} (R)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onToggleTranscript}
                    className={plain}
                  />
                )}
              </>
            )}
            {isFeatureVisible(features, "subtitles") && (
              <Button
                icon="pi pi-comments"
                rounded
                text
                disabled={isFeatureDisabled(features, "subtitles")}
                aria-label={t("tracks")}
                tooltip={`${t("tracks")} (L)`}
                tooltipOptions={{ position: "top" }}
                onClick={onToggleSubtitles}
                className={plain}
              />
            )}
            {narrow ? (
              isFeatureVisible(features, "moreMenu") && moreItems.length > 0 && (
                <>
                  <Button
                    icon="pi pi-ellipsis-v"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "moreMenu")}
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
                    title={t("moreActions")}
                    model={moreItems}
                    onShow={() => onMenuVisibleChange(true)}
                    onHide={() => onMenuVisibleChange(false)}
                  />
                </>
              )
            ) : (
              <>
                {isFeatureVisible(features, "fileInfo") && (
                  <Button
                    icon="pi pi-info-circle"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "fileInfo")}
                    aria-label={t("fileInfo")}
                    tooltip={`${t("fileInfo")} (I)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onInfo}
                    className={plain}
                  />
                )}
                {keyboard && isFeatureVisible(features, "shortcuts") && (
                  <Button
                    icon="pi pi-question-circle"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "shortcuts")}
                    aria-label={t("shortcutsTitle")}
                    tooltip={`${t("shortcutsTitle")} (?)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={onHelp}
                    className={plain}
                  />
                )}
                {isFeatureVisible(features, "settings") && (
                  <Button
                    icon="pi pi-cog"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "settings")}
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
                    disabled={disableQuality}
                    aria-label={t("quality")}
                    aria-haspopup="menu"
                    tooltip={`${t("quality")}: ${currentQualityLabel}`}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => qualityMenu.current?.toggle(e)}
                    className={quality.currentLevel !== -1 ? size : plain}
                  />
                )}
                {isFeatureVisible(features, "speed") && !p.live && (
                  <Button
                    icon="pi pi-gauge"
                    rounded
                    text={Math.abs(p.speed - 1) < 0.01}
                    disabled={isFeatureDisabled(features, "speed")}
                    aria-label={t("speed")}
                    aria-haspopup="menu"
                    tooltip={`${t("speed")}: ${speedLabel(p.speed)}`}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => speedMenu.current?.toggle(e)}
                    className={Math.abs(p.speed - 1) >= 0.01 ? size : plain}
                  />
                )}
                {showAudio && (
                  <Button
                    icon="pi pi-headphones"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "audioTracks")}
                    aria-label={t("audioTrack")}
                    aria-haspopup="menu"
                    tooltip={audioKey ? `${t("audioTrack")} (${keyParts(audioKey).join("+")})` : t("audioTrack")}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => audioMenu.current?.toggle(e)}
                    className={plain}
                  />
                )}
                {isFeatureVisible(features, "aspectRatio") && (
                  <Button
                    icon="pi pi-expand"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "aspectRatio")}
                    aria-label={t("aspect")}
                    aria-haspopup="menu"
                    tooltip={`${t("aspect")} (Z)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={(e) => aspectMenu.current?.toggle(e)}
                    className={plain}
                  />
                )}
                {/* Phone apps already fill the screen. */}
                {!isAndroid && isFeatureVisible(features, "fullscreen") && (
                  <Button
                    icon="pi pi-window-maximize"
                    rounded
                    text
                    disabled={isFeatureDisabled(features, "fullscreen")}
                    aria-label={t("fullscreen")}
                    tooltip={`${t("fullscreen")} (F)`}
                    tooltipOptions={{ position: "top" }}
                    onClick={() => {
                      if (isFeatureEnabled(features, "fullscreen")) void api.toggleFullscreen();
                    }}
                    className={plain}
                  />
                )}
              </>
            )}
            <PopupMenu
              ref={qualityMenu}
              title={t("quality")}
              model={qualityMenuItems}
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
            <PopupMenu
              ref={speedMenu}
              title={t("speed")}
              model={speedMenuItems}
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
            <PopupMenu
              ref={audioMenu}
              title={t("audio")}
              model={audioMenuItems}
              className="max-w-[min(24rem,92vw)]"
              onShow={() => onMenuVisibleChange(true)}
              onHide={() => onMenuVisibleChange(false)}
            />
            <PopupMenu
              ref={aspectMenu}
              title={t("aspect")}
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

/** Stands in for the time and seek bar in a live room. Paused, it shows that
 *  playing again catches up with what is happening now. */
function LiveBadge({ paused }: { paused: boolean }) {
  return (
    <span
      className={cx(
        "beyt-live-badge ms-1 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-bold tracking-wide sm:ms-2",
        paused ? "bg-white/15 text-zinc-200" : "bg-red-600 text-white",
      )}
      title={paused ? t("liveBehind") : undefined}
    >
      <span className={cx("size-1.5 rounded-full", paused ? "bg-zinc-300" : "animate-pulse bg-white")} aria-hidden />
      {t("live")}
    </span>
  );
}
