import { createContext, useContext, type ReactNode } from "react";
import type { PlayerFeatures } from "./types";

export interface BeytClassNames {
  topBar?: string;
  topTitle?: string;
  bottomBar?: string;
  controlButton?: string;
  timeLabel?: string;
  seekBar?: string;
  seekTrack?: string;
  seekBuffered?: string;
  seekHover?: string;
  seekFill?: string;
  seekThumb?: string;
  seekTooltip?: string;
  levelIndicator?: string;
  levelTrack?: string;
  levelFill?: string;
  upNextCard?: string;
  popupMenu?: string;
  sheetMenu?: string;
  dialog?: string;
  sidebar?: string;
  wordPopup?: string;
  loadingOverlay?: string;
}

interface BeytUiContextValue {
  classNames: BeytClassNames;
  features?: PlayerFeatures;
}

const BeytUiContext = createContext<BeytUiContextValue>({ classNames: {} });

export function BeytUiProvider({
  classNames,
  features,
  children,
}: {
  classNames?: BeytClassNames;
  features?: PlayerFeatures;
  children: ReactNode;
}) {
  return (
    <BeytUiContext.Provider value={{ classNames: classNames ?? {}, features }}>
      {children}
    </BeytUiContext.Provider>
  );
}

export function useBeytUi(): BeytUiContextValue {
  return useContext(BeytUiContext);
}

/** Joins non-empty class names cleanly. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
