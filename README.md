# Beyt (بیت)

A Linux video player for language learning that shows two or more subtitle
tracks at once, usually Persian and English. A *beyt* is a Persian couplet: two
lines read as a pair.

Design doc: https://claude.ai/code/artifact/b8b79f1d-fec3-401d-ad8e-f2513ef35b14

## Install

Beyt is packaged as a Nix flake. Installing it puts `beyt` on your PATH and
adds a **Beyt** entry (with icon) to your app launcher, which also accepts
video files from "Open with".

```sh
cd ~/Projects/video-player
nix profile install .#beyt       # release build: takes a few minutes the first time
```

The first time you click a subtitle word, Beyt offers to download its offline
English ↔ Persian dictionary (Wiktionary, about 13 MB). You can also install or
update it from Settings → Learning.

Then start it from the launcher, or from a terminal:

```sh
beyt                             # opens the library
beyt movie.mkv                   # plays a file directly
```

**Update** after pulling or changing code: `nix profile upgrade beyt` rebuilds
from the repo and replaces the installed version.

**Uninstall:** `nix profile remove beyt`. Your library, vocabulary and settings
stay in `~/.local/share/app.beyt.player/` until you delete that folder.

**Try it without installing:** `nix run .` runs the release build once.

On NixOS you can also add it declaratively: add this repo as a flake input and
put `inputs.beyt.packages.${pkgs.system}.default` in
`environment.systemPackages` or Home Manager's `home.packages`.

The installed app and the development build share the same data folder, so
watch history, vocabulary, settings and the dictionary are the same in both.

## Develop

```sh
nix develop                      # Rust, libmpv, ffmpeg, WebKitGTK, Node, pnpm
pnpm install
./scripts/make-sample.sh         # sample videos + EN/FA subtitles
./scripts/build-dictionary.sh    # optional: the dictionary, without going through the app
./scripts/make-icons.sh          # after editing src-tauri/icons/design/*.svg
cargo tauri dev -- -- "$PWD/samples/sync-test.mkv"
```

Subtitle files next to the video that start with its name (`Movie.fa.srt`,
`Movie.en.srt`) load on their own; more can be passed after the video path.

Every key can be changed in Settings → Keyboard shortcuts; press `?` in the app for the full list.

| Key | Action |
| --- | --- |
| Space | Pause / play |
| ← / → | Seek (step set in Settings) |
| ↑ / ↓ , M | Volume, mute |
| - / = , 0 | Slower, faster, normal speed |
| # | Next audio track |
| A / D | Previous / next subtitle line |
| S | Replay current line |
| Tab | Select next track |
| Click a word | Dictionary popup (pauses); Save word adds it to Vocabulary |
| W | Save the current line to Vocabulary |
| P | Auto-pause after each line |
| R | Transcript (both languages, click to jump) |
| L | Subtitles panel |
| [ / ] | Selected track offset −/+ 100 ms |
| B | Selected track: show / blur / hide |
| T | Selected track: top / bottom |
| F, double-click | Fullscreen |
| I | Info panel |
| Esc | Back to the library |
| ? or F1 | All keyboard shortcuts |
| , | Settings |
| Ctrl+Q | Quit |

On a touch screen (`src/gestures.ts`):

| Gesture | Action |
| --- | --- |
| Tap | Show / hide the controls |
| Double-tap left / right third | Seek back / forward; keep tapping to go further |
| Double-tap the middle | Pause / play |
| Swipe up / down, start half | Brightness |
| Swipe up / down, end half | Volume |
| Drag sideways | Scrub (seeks on release) |
| Press and hold | Play at 2× while held |
| Swipe sideways on a subtitle line | Previous / next line |
| Tap a word | Dictionary popup |

## Use Beyt in a web page (npm package)

The player and library also run in a browser, as a React component:

```sh
npm install beyt react react-dom
```

```tsx
import { Beyt } from "beyt";
import "beyt/style.css";

// Give the parent a size: Beyt fills it.
<div style={{ height: "100vh" }}>
  <Beyt theme="dark" color="teal" />
</div>;
// Without React in your app: mountBeyt(element, { theme: "light", color: "green" }) returns a function that removes it.
```

### Theming and Colors for Beyt Layer

You can declare theme and color either programmatically or declaratively:

1. **Via component props / options**:
   - `theme`: `"dark" | "light" | "auto"` (defaults to host app theme or system preference).
   - `color`: Predefined palette (`"blue" | "green" | "amber" | "cyan" | "indigo" | "pink" | "purple" | "teal"`) or custom hex/RGB (`"#10b981"`).

2. **Via CSS Cascade Layers (`@layer beyt`)**:
   Beyt's styles and custom properties are scoped inside `@layer beyt`. You can declare or override theme variables and colors in your CSS without specificity battles:
   ```css
   @layer beyt {
     .beyt-layer {
       --accent: #10b981;
       --word-accent: 16 185 129;
     }
   }
   ```

### Configuring Optional Player Features

Developers can selectively show or hide any player control or feature by passing `features` to `<Beyt />` or `mountBeyt`:

```tsx
<Beyt
  initialFile="/path/to/video.mp4"
  features={{
    speed: true,         // Playback speed control (1×, 2×, 4×, and custom dialog)
    subtitles: true,     // Subtitle tracks button and panel
    settings: false,     // Hide settings dialog button
    fileInfo: false,     // Hide file info dialog button
    shortcuts: false,    // Hide keyboard shortcuts help button
    transcript: false,   // Hide transcript button
  }}
/>
```

### Live rooms (LiveKit)

Beyt in the browser can join a [LiveKit](https://docs.livekit.io/transport/)
room and play it live. Live transcriptions from LiveKit agents (the
`lk.transcription` text streams) become subtitle tracks that fill in as people
speak, one per speaker and script. A room with an English transcriber and a
Persian translator shows both at once, and word lookup, saving lines and the
transcript work as they do for a video. Pausing freezes the picture; playing
again catches up with the stream.

```tsx
<Beyt
  liveRoom={{
    url: "wss://my-project.livekit.cloud",
    token: () => fetch("/api/livekit-token").then((r) => r.text()), // or a token string
    title: "Persian class",   // defaults to the room's name
  }}
/>
```

Without `liveRoom`, the library has a **Join live room** button (hide it with
`features={{ liveRooms: false }}`). Viewers paste a server address and an
access token, or just type a room name when the connected `server` signs tokens
(`POST /live/token`, built into the example gateway). Live rooms need WebRTC
in the page, so the desktop and Android apps don't have them yet.

Browsers play MP4 and WebM; embedded subtitle tracks, the offline dictionary and
subtitle matching need the desktop app. To browse videos on FTP, SFTP, WebDAV or
cloud storage, and to keep history and saved words on a server, pass `sources`
and `server`: see [docs/BACKEND_API.md](docs/BACKEND_API.md) and the example
gateway in [server/](server/README.md).

## Android (in progress)

```sh
nix develop .#android            # Android SDK + NDK, JDK 17, Rust with Android targets
pnpm install
./scripts/build-android.sh       # release APK for arm64 phones
./scripts/build-android.sh --aab # App Bundle for Google Play
cargo tauri android dev          # run on a connected phone with live reload
```

The first run generates the Android Studio project in `src-tauri/gen/android`,
which is kept in git. The APK lands in
`src-tauri/gen/android/app/build/outputs/apk/universal/release/`; install it
with `adb install -r <apk>`.

Release builds are signed with the local debug key, which is fine for your
own phone. For Google Play, create a release key once (keep it and its
passwords safe: every later update must be signed with it) and describe it in
`src-tauri/gen/android/keystore.properties`, which git ignores:

```sh
keytool -genkey -v -keystore ~/beyt-release.jks -keyalg RSA -keysize 4096 -validity 10000 -alias beyt
```

```properties
storeFile=/home/you/beyt-release.jks
storePassword=...
keyAlias=beyt
keyPassword=...
```

On Android, Media3 ExoPlayer plays the video in a `SurfaceView` under the
transparent webview (`gen/android/.../PlayerPlugin.kt`), the way mpv sits under
WebKitGTK on the desktop. `src-tauri/src/player_android.rs` answers the same
mpv calls as `player.rs` by forwarding them to that plugin. The library reads
files by path, so Beyt asks for all-files access the first time a folder is
opened. Features built on ffmpeg (embedded subtitles, thumbnails, subtitle
matching, vocabulary clips) aren't available on Android.

## Layout

- `src-tauri/src/lib.rs`: the app and its commands; `main.rs` starts it on the desktop
- `src-tauri/src/player.rs`: mpv, and its OpenGL video surface under the webview
- `src-tauri/src/subs.rs`: sidecar discovery, encoding detection, SRT/VTT parsing, Persian fixes
- `src/`: the TypeScript overlay (clock, cue lookup, track rendering, keys)

## How the video and overlay fit together

mpv renders through its OpenGL render API into a `GtkGLArea`. The area sits under
Tauri's WebKitGTK webview in a `GtkOverlay`, and the webview's transparent page
draws the subtitles. Everything stays in one window, so it works on Wayland
compositors (tested on niri) without positioning a separate overlay window.

## Spike results (milestone 0, 2026-10-11)

- Video under a transparent webview works on niri (Wayland), AMD Raven Ridge.
- Hardware decoding is active (`vaapi-copy`), rendering at the video's 30 fps.
- Subtitles switch within about one frame of the burned-in clock in the
  sync-test video (checked with screenshots 0.43 s apart).
- A Windows-1256 Persian file decodes correctly; Arabic letter forms and flipped
  punctuation are fixed.
- Debug build uses about 45% of one core. Follow-up: pass the Wayland display
  to mpv for zero-copy `vaapi` instead of `vaapi-copy`, and measure a release build.

## License

GPL-3.0-or-later; see [LICENSE](LICENSE). Changes are listed in
[CHANGELOG.md](CHANGELOG.md).
