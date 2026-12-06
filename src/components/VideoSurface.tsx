import { type ReactNode, useEffect, useRef, useState } from "react";

import { engine } from "../backend/engine";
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
      {loading && <LoadingOverlay loadingIndicator={loadingIndicator} />}
    </div>
  );
}
