// The audio track menu, shared by the control bar and the right-click menu.

import { pickAudio } from "./platform";
import type { MenuItem } from "primereact/menuitem";

import { isFeatureDisabled, isFeatureVisible } from "./features";
import { player } from "./hooks";
import { t } from "./i18n";
import { audioLabel } from "./player";
import type { PlayerFeatures } from "./types";
import { toast } from "./ui";

/** Audio files the add dialog offers (see audio.rs). */
const EXTENSIONS = ["mka", "mp3", "m4a", "aac", "ac3", "eac3", "a52", "ec3", "dts", "flac", "ogg", "oga", "opus", "wav", "wv"];

/** Asks for an audio file and plays it alongside the video, e.g. a dub kept next to it. */
export async function addAudioFile(): Promise<void> {
  const path = await pickAudio(t("audioFiles"), EXTENSIONS, player.media?.folder);
  if (!path) return;
  await player.addAudio(path).catch((e) => toast(String(e), 5000));
}

/** Builds one menu row in the caller's style. */
export type AudioRow = (label: string, icon: string | null, command: () => void, disabled?: boolean) => MenuItem;

/** The tracks (the playing one ticked), and the actions: adding a file and
 *  removing added ones. Each menu lays the two parts out its own way. */
export function audioItems(row: AudioRow, features?: PlayerFeatures): { tracks: MenuItem[]; actions: MenuItem[] } {
  const tracks = player.audio.map((a) =>
    row(
      a.supported ? audioLabel(a) : `${audioLabel(a)} (${t("cantPlay")})`,
      a.selected ? "pi pi-check" : null,
      () => player.selectAudio(a),
      !a.supported,
    ),
  );
  if (!isFeatureVisible(features, "addAudio")) {
    return { tracks, actions: [] };
  }
  const addDisabled = isFeatureDisabled(features, "addAudio");
  const remove = player.audio
    .filter((a) => a.added)
    .map((a) =>
      row(
        t("removeAudio", { name: a.detail }),
        "pi pi-trash",
        () => {
          void player.removeAudio(a).catch((e) => toast(String(e), 5000));
        },
        addDisabled,
      ),
    );
  return { actions: [row(t("addAudio"), "pi pi-plus", () => void addAudioFile(), addDisabled), ...remove], tracks };
}

/** "Audio track: English · 5.1", for a menu row that opens the track menu. */
export function audioMenuLabel(): string {
  const playing = player.selectedAudio();
  return playing ? `${t("audioTrack")}: ${audioLabel(playing)}` : t("audioTrack");
}
