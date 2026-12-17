import { Button } from "primereact/button";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { engine } from "../backend/engine";
import { type LiveState, liveState, onLiveState, startLiveAudio } from "../backend/live";
import { player } from "../hooks";
import { t } from "../i18n";
import { toast } from "../ui";
import { cx, useBeytUi } from "../uiConfig";

function DefaultLoader() {
  return (
    <div
      className="h-10 w-10 animate-spin rounded-full border-4 border-white/20"
      style={{ borderTopColor: "var(--accent, #60a5fa)" }}
    />
  );
}

export function LoadingOverlay({ loadingIndicator }: { loadingIndicator?: ReactNode }) {
  const { classNames } = useBeytUi();
  return (
    <div
      aria-live="polite"
      aria-busy="true"
      className={cx(
        "beyt-loading-overlay pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30",
        classNames.loadingOverlay,
      )}
    >
      {loadingIndicator ?? <DefaultLoader />}
    </div>
  );
}

/** The picture in the browser build, where there is no mpv window under the page.
 *  Clicks pass through to the app, which handles them like it does on the desktop. */
export function VideoSurface({ visible, loadingIndicator }: { visible: boolean; loadingIndicator?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(() => engine.isLoading());
  const live = useSyncExternalStore(onLiveState, liveState);

  useEffect(() => {
    setLoading(engine.isLoading());
    return engine.onLoading(setLoading);
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    el.appendChild(engine.video);
    return () => void engine.video.remove();
  }, []);

  return (
    <div
      className="pointer-events-none absolute inset-0 bg-black"
      style={{ display: visible ? "block" : "none" }}
    >
      <div ref={host} aria-hidden className="h-full w-full" />
      {live.status !== "idle" && <LiveStatus state={live} />}
      {loading && live.status !== "reconnecting" && <LoadingOverlay loadingIndicator={loadingIndicator} />}
    </div>
  );
}

/** What a live room shows when there's no picture: waiting for the host, a
 *  voice with no camera, a dropped connection, or the end of the stream. */
function LiveStatus({ state }: { state: LiveState }) {
  const unmute = state.audioBlocked && state.status !== "ended" && (
    <Button
      icon="pi pi-volume-up"
      label={t("liveUnmute")}
      rounded
      className="pointer-events-auto shadow-lg"
      onClick={(e) => {
        e.stopPropagation();
        startLiveAudio();
      }}
    />
  );

  let card: ReactNode = null;
  if (state.status === "reconnecting") {
    card = (
      <Card icon={<i className="pi pi-spin pi-spinner text-2xl" aria-hidden />} title={t("liveReconnecting")} />
    );
  } else if (state.status === "ended") {
    card = (
      <Card icon={<i className="pi pi-stop-circle text-2xl" aria-hidden />} title={t("liveEnded")} hint={state.endReason}>
        <Button
          icon="pi pi-refresh"
          label={t("liveRejoin")}
          outlined
          size="small"
          className="pointer-events-auto mt-2"
          onClick={(e) => {
            e.stopPropagation();
            const path = player.media?.path;
            if (path) void player.open(path).catch((err) => toast(String(err instanceof Error ? err.message : err), 5000));
          }}
        />
      </Card>
    );
  } else if (state.status === "waiting") {
    card = (
      <Card
        icon={<span className="size-3 animate-pulse rounded-full bg-red-500" aria-hidden />}
        title={t("liveWaiting")}
        hint={t("liveWaitingHint")}
      />
    );
  } else if (state.status === "playing" && !state.video) {
    card = (
      <Card
        icon={
          <span className="relative flex size-16 items-center justify-center rounded-full bg-white/10">
            <span className="absolute inset-0 animate-ping rounded-full bg-white/10 [animation-duration:2s]" aria-hidden />
            <i className="pi pi-volume-up text-2xl" aria-hidden />
          </span>
        }
        title={state.speaker ?? t("liveAudioOnly")}
        hint={state.speaker ? t("liveAudioOnly") : null}
      />
    );
  }

  if (!card && !unmute) return null;
  return (
    <div aria-live="polite" className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center">
      {card}
      {unmute}
    </div>
  );
}

function Card({ icon, title, hint, children }: { icon: ReactNode; title: string; hint?: string | null; children?: ReactNode }) {
  return (
    <div className="flex max-w-sm flex-col items-center gap-3 text-zinc-100">
      <div className="flex min-h-10 items-center justify-center text-zinc-300">{icon}</div>
      <h2 className="m-0 text-lg font-semibold" dir="auto">
        {title}
      </h2>
      {hint && (
        <p className="m-0 text-sm leading-relaxed text-zinc-400" dir="auto">
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}
