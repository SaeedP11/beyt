import { ContextMenu } from "primereact/contextmenu";
import type { MenuItem, MenuItemOptions } from "primereact/menuitem";
import { useEffect, useRef, useState } from "react";

import { api, isAndroid } from "../api";
import { audioItems, audioMenuLabel } from "../audio";
import * as clock from "../clock";
import { isActionDisabled, isActionVisible, isFeatureDisabled, isFeatureVisible } from "../features";
import { hasHardKeyboard, player } from "../hooks";
import { t } from "../i18n";
import { type Action, type Keymap, keyParts, keysFor } from "../keymap";
import { popupMotions } from "../motion";
import { ASPECTS, aspectLabel, SPEEDS, speedLabel } from "../player";
import { getSettings } from "../settings";
import { sheetEdge } from "../sheet";
import { translateExternally } from "../translate";
import type { PlayerFeatures } from "../types";
import { toast } from "../ui";
import { MenuSheet } from "./SheetMenu";

/** Right-clicks here keep the browser's menu (copy and paste). */
const NATIVE = "input, textarea, [contenteditable='true']";
/** Right-clicks here show no menu at all: an app menu over a dialog or panel would be out of place. */
const QUIET = ".p-dialog-mask, .p-sidebar-mask.p-component-overlay, .p-sidebar, .p-overlaypanel, .p-contextmenu";

interface Props {
  screen: "loading" | "library" | "player";
  /** The player is locked: the menu offers only unlocking. */
  locked: boolean;
  features?: PlayerFeatures;
  /** Runs an action the same way its keyboard shortcut does. */
  runAction: (action: Action) => void;
  /** Opens the dictionary popup for a subtitle word. */
  onLookUp: (event: MouseEvent, wordEl: HTMLElement) => void;
  onBack: () => void;
  onCustomSpeed: () => void;
  onVisibleChange: (visible: boolean) => void;
}

/**
 * A menu row: icon slot, label, then the action's first shortcut or a submenu
 * arrow at the end. Every row uses this so icons and labels line up.
 */
function row(
  label: string,
  icon: string | null,
  end: string | MenuItem[] | undefined,
  command?: () => void,
  disabled?: boolean,
): MenuItem {
  const items = Array.isArray(end) ? end : undefined;
  const keys = typeof end === "string" ? end : undefined;
  return {
    label,
    // For the sheet menu; the context menu draws rows with the template.
    icon: icon ?? undefined,
    command: disabled ? undefined : command,
    disabled,
    items,
    template: (_item: MenuItem, o: MenuItemOptions) => (
      <a className={`${o.className} gap-3 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
        <span className={`${o.iconClassName} m-0! w-4 shrink-0 ${icon ?? ""}`} />
        <span className={`${o.labelClassName} flex-1`}>{label}</span>
        {keys && (
          <span className="ps-6 text-xs text-zinc-500" dir="ltr">
            {keyParts(keys).join("+")}
          </span>
        )}
        {items && <span className="pi pi-angle-right text-xs text-zinc-500 rtl:rotate-180" />}
      </a>
    ),
  };
}

/** Beyt's own right-click menu, in place of the webview's browser menu. On
    small screens (a long press on touch) it opens as a sheet instead. */
export function AppContextMenu(props: Props) {
  const menu = useRef<ContextMenu>(null);
  const [model, setModel] = useState<MenuItem[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(NATIVE)) return;
      // Shift+right-click still reaches Inspect Element while developing.
      if (import.meta.env.DEV && e.shiftKey) return;
      e.preventDefault();
      const p = latest.current;
      if (p.screen === "loading" || target.closest(QUIET)) return;

      const keymap = getSettings().keymap;
      const nextModel = cleanSeparators(
        p.screen !== "player"
          ? libraryItems(keymap, p.runAction, p.features)
          : p.locked
            ? isActionVisible(p.features, "lock")
              ? [actionRow("lock", t("unlock"), "pi pi-lock-open", keymap, p.runAction, isActionDisabled(p.features, "lock"))]
              : []
            : playerItems(target, e, keymap, p),
      );
      if (nextModel.length === 0) return;
      setModel(nextModel);
      if (sheetEdge()) {
        setSheetOpen(true);
        p.onVisibleChange(true);
      } else {
        menu.current?.show(e as unknown as React.SyntheticEvent);
      }
    };
    window.addEventListener("contextmenu", onContextMenu);
    return () => window.removeEventListener("contextmenu", onContextMenu);
  }, []);

  const hideSheet = () => {
    setSheetOpen(false);
    props.onVisibleChange(false);
  };

  return (
    <>
      <ContextMenu
        transitionOptions={popupMotions.contextMenu}
        ref={menu}
        model={model}
        className="min-w-60"
        onShow={() => props.onVisibleChange(true)}
        onHide={() => props.onVisibleChange(false)}
      />
      <MenuSheet visible={sheetOpen} items={model} onHide={hideSheet} />
    </>
  );
}

function cleanSeparators(items: MenuItem[]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const item of items) {
    if (item.separator) {
      if (out.length > 0 && !out[out.length - 1]!.separator) out.push(item);
    } else {
      out.push(item);
    }
  }
  if (out.length > 0 && out[out.length - 1]!.separator) out.pop();
  return out;
}

function actionRow(
  action: Action,
  label: string,
  icon: string | null,
  keymap: Keymap,
  run: (a: Action) => void,
  disabled?: boolean,
) {
  return row(label, icon, keysFor(action, keymap)[0], () => run(action), disabled);
}

/** Keyboard shortcuts, offered only when there is a keyboard to press them on. */
function helpRow(keymap: Keymap, run: (a: Action) => void, features?: PlayerFeatures): MenuItem[] {
  return hasHardKeyboard() && isActionVisible(features, "help")
    ? [actionRow("help", t("shortcutsTitle"), "pi pi-question-circle", keymap, run, isActionDisabled(features, "help"))]
    : [];
}

/** The audio tracks, and adding or removing audio files. */
function audioRow(features?: PlayerFeatures, disabled?: boolean): MenuItem | null {
  const { tracks, actions } = audioItems(
    (label, icon, command, itemDisabled) => row(label, icon, undefined, command, itemDisabled || disabled),
    features,
  );
  if (tracks.length === 0 && actions.length === 0) return null;
  return row(
    audioMenuLabel(),
    "pi pi-headphones",
    [...tracks, ...(tracks.length && actions.length ? [{ separator: true }] : []), ...actions],
    undefined,
    disabled,
  );
}

function libraryItems(keymap: Keymap, run: (a: Action) => void, features?: PlayerFeatures): MenuItem[] {
  const items: MenuItem[] = [...helpRow(keymap, run, features)];
  if (isActionVisible(features, "settings")) {
    items.push(actionRow("settings", t("settings"), "pi pi-cog", keymap, run, isActionDisabled(features, "settings")));
  }
  if (isActionVisible(features, "fullscreen")) {
    items.push(
      actionRow("fullscreen", t("fullscreen"), "pi pi-window-maximize", keymap, run, isActionDisabled(features, "fullscreen")),
    );
  }
  if (isActionVisible(features, "quit")) {
    items.push({ separator: true });
    items.push(actionRow("quit", t("act_quit"), "pi pi-power-off", keymap, run, isActionDisabled(features, "quit")));
  }
  return items;
}

function playerItems(
  target: HTMLElement,
  event: MouseEvent,
  keymap: Keymap,
  props: Props,
): MenuItem[] {
  const { runAction: run, onLookUp, onBack, onCustomSpeed, features } = props;
  const items: MenuItem[] = [];

  // A subtitle line under the pointer comes first: that's what was clicked.
  const line = target.closest(".track .line") ? player.lineAt(target) : null;
  if (line) {
    const isWord = target.classList.contains("word");
    const word = isWord ? (target.textContent ?? "").trim() : "";
    if (word && isFeatureVisible(features, "wordLookup")) {
      // After the menu's own click has finished, or the popup would see it as an outside click.
      items.push(
        row(
          t("lookUp", { word }),
          "pi pi-book",
          undefined,
          () => setTimeout(() => onLookUp(event, target)),
          isFeatureDisabled(features, "wordLookup"),
        ),
      );
    }
    if (isFeatureVisible(features, "lineNavigation")) {
      items.push(
        row(
          t("playThisLine"),
          "pi pi-replay",
          undefined,
          () => player.playLine(line),
          isFeatureDisabled(features, "lineNavigation"),
        ),
      );
    }
    if (isFeatureVisible(features, "copyLine")) {
      items.push(
        row(
          t("copyLine"),
          "pi pi-copy",
          undefined,
          () => {
            void navigator.clipboard.writeText(line.cue.text).then(() => toast(t("copied")));
          },
          isFeatureDisabled(features, "copyLine"),
        ),
      );
    }
    if (isAndroid && isFeatureVisible(features, "translateLine")) {
      items.push(
        row(
          t("translateLine"),
          "pi pi-language",
          undefined,
          () => translateExternally(line.cue.text, line.view.track.lang),
          isFeatureDisabled(features, "translateLine"),
        ),
      );
    }
    if (isActionVisible(features, "saveLine")) {
      items.push(
        row(
          t("saveThisLine"),
          "pi pi-bookmark",
          undefined,
          () => void player.saveLine(line),
          isActionDisabled(features, "saveLine"),
        ),
      );
    }
    items.push({ separator: true });
  }

  const { paused, speed } = clock.snapshot();
  if (isActionVisible(features, "togglePause")) {
    items.push(
      actionRow(
        "togglePause",
        paused ? t("play") : t("pause"),
        paused ? "pi pi-play" : "pi pi-pause",
        keymap,
        run,
        isActionDisabled(features, "togglePause"),
      ),
    );
  }
  if (!line && isActionVisible(features, "replayLine")) {
    items.push(
      actionRow("replayLine", t("act_replayLine"), "pi pi-replay", keymap, run, isActionDisabled(features, "replayLine")),
    );
  }
  if (isActionVisible(features, "restart")) {
    items.push(
      actionRow(
        "restart",
        t("act_restart"),
        "pi pi-step-backward-alt",
        keymap,
        run,
        isActionDisabled(features, "restart"),
      ),
    );
  }
  if (player.selectedView() && isActionVisible(features, "autoPause")) {
    items.push(
      actionRow(
        "autoPause",
        t("autoPause"),
        player.autoPause ? "pi pi-check" : null,
        keymap,
        run,
        isActionDisabled(features, "autoPause"),
      ),
    );
  }
  if (isFeatureVisible(features, "speed")) {
    const speedDisabled = isFeatureDisabled(features, "speed");
    items.push(
      row(
        `${t("speed")}: ${speedLabel(speed)}`,
        "pi pi-gauge",
        [
          ...SPEEDS.map((n) =>
            row(
              n === 1 ? `1× (${t("speedNormal")})` : `${n}×`,
              Math.abs(n - speed) < 0.01 ? "pi pi-check" : null,
              undefined,
              () => {
                void api.setMpvOption("speed", String(n)).then(() => toast(t("speedToast", { n: n === 1 ? "1.0" : n })));
              },
              speedDisabled,
            ),
          ),
          { separator: true },
          row(
            `${t("customSpeed")}...`,
            !SPEEDS.some((n) => Math.abs(n - speed) < 0.01) ? "pi pi-check" : "pi pi-sliders-h",
            undefined,
            () => setTimeout(onCustomSpeed),
            speedDisabled,
          ),
        ],
        undefined,
        speedDisabled,
      ),
    );
  }
  if (isFeatureVisible(features, "audioTracks")) {
    const audio = audioRow(features, isFeatureDisabled(features, "audioTracks"));
    if (audio) items.push(audio);
  }
  if (isFeatureVisible(features, "aspectRatio")) {
    const aspectDisabled = isFeatureDisabled(features, "aspectRatio");
    items.push(
      row(
        `${t("aspect")}: ${aspectLabel(player.aspect)}`,
        "pi pi-expand",
        ASPECTS.map((a) =>
          row(aspectLabel(a), a === player.aspect ? "pi pi-check" : null, undefined, () => player.setAspect(a), aspectDisabled),
        ),
        undefined,
        aspectDisabled,
      ),
    );
  }
  items.push({ separator: true });
  if (isActionVisible(features, "subtitles")) {
    items.push(actionRow("subtitles", t("tracks"), "pi pi-comments", keymap, run, isActionDisabled(features, "subtitles")));
  }
  if (player.selectedView() && isActionVisible(features, "transcript")) {
    items.push(
      actionRow("transcript", t("transcript"), "pi pi-align-left", keymap, run, isActionDisabled(features, "transcript")),
    );
  }
  if (isActionVisible(features, "info")) {
    items.push(actionRow("info", t("fileInfo"), "pi pi-info-circle", keymap, run, isActionDisabled(features, "info")));
  }
  items.push({ separator: true });
  if (isActionVisible(features, "fullscreen")) {
    items.push(
      actionRow(
        "fullscreen",
        t("fullscreen"),
        "pi pi-window-maximize",
        keymap,
        run,
        isActionDisabled(features, "fullscreen"),
      ),
    );
  }
  if (isActionVisible(features, "help")) {
    items.push(...helpRow(keymap, run, features));
  }
  if (isActionVisible(features, "settings")) {
    items.push(actionRow("settings", t("settings"), "pi pi-cog", keymap, run, isActionDisabled(features, "settings")));
  }
  items.push({ separator: true });
  if (isActionVisible(features, "lock")) {
    items.push(actionRow("lock", t("lock"), "pi pi-lock", keymap, run, isActionDisabled(features, "lock")));
  }
  // Not the "back" action: with a panel open that only closes the panel.
  if (isActionVisible(features, "back")) {
    items.push(
      row(
        t("back"),
        "pi pi-arrow-left rtl:rotate-180",
        keysFor("back", keymap)[0],
        onBack,
        isActionDisabled(features, "back"),
      ),
    );
  }
  return items;
}
