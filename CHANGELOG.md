# Changelog

Beyt follows [semantic versioning](https://semver.org). Until 1.0.0, settings
and the data in `~/.local/share/app.beyt.player/` may change between versions.

## 0.41.1 (2026-12-28)

### Fixed

- The quality menu shows the usual names (480p, 720p, 1080p) for wide films
  too. It showed the height of the picture, such as 804p for a film in 1080p.

## 0.41.0 (2026-12-27)

### Added

- An app that hosts Beyt can give each subtitle of its own source a title
  (`RemoteEntry.title`). The player shows that title in the subtitle list, the
  transcript and the file browser, in place of the language and file name.

## 0.40.0 (2026-12-26)

### Added

- In the browser, automatic quality knows how fast your internet is before a
  stream starts. The speed measured while you watch is remembered on that
  device, so the next video opens at once in a quality your connection can
  carry: sharp on a fast one, quick to start on a slow one. On a phone, Wi-Fi
  and mobile data are remembered separately.

### Fixed

- Choosing another quality, or going back to Auto, no longer stops the picture
  to load again. The new quality takes over a few seconds later.

## 0.39.0 (2026-12-25)

### Added

- In the browser, a stream with several audio languages (HLS) can be switched
  between them, from the player's audio button, the right-click menu or the
  `#` key. The choice is remembered for the rest of the series, as on the
  desktop.

## 0.38.1 (2026-12-20)

### Fixed

- Beyt embedded in another Tauri app (such as an Android app built around the
  package) plays videos again. It used to take that app for Beyt's own and look
  for a native player that wasn't there, so nothing appeared; it now plays in
  the page as it does in a browser.

## 0.38.0 (2026-12-17)

### Added

- Beyt in the browser can join a LiveKit live room and play it. Use **Join
  live room** in the library and paste the server address and the access token
  from the host. If your Beyt server can sign tokens, the room's name is enough.
  Apps that embed Beyt can open a room straight away with the new `liveRoom`
  option.
- When a room has a transcription agent, what people say shows as subtitles
  while they speak. Each language becomes its own track, so an English
  transcript and a Persian translation show together like a video's two
  subtitle tracks. Word lookup, saving lines and the transcript all work.
- A red LIVE badge takes the place of the time and seek bar. Pausing freezes
  the picture, and playing again catches up with the stream. Rewinding,
  skipping and speed changes are turned off, with a short note saying why.
- While nobody is sharing yet, the player says it is waiting for the stream to
  start. Rooms with sound only show who is speaking. A dropped connection shows
  that it is reconnecting, and when the room ends you can join it again. If
  the browser blocks sound, a **Turn on sound** button appears.
- The example gateway can hand out watch-only LiveKit tokens (`POST
  /live/token`) once you add your LiveKit project to its config.

## 0.37.3 (2026-12-15)

### Fixed

- On a phone held sideways, the transcript now slides in from the same edge as
  the settings and the other sheets. Before, it came from the opposite side and
  covered the back and play buttons.

## 0.37.2 (2026-12-15)

### Fixed

- On touch screens, tapping a player button no longer leaves a tooltip with a
  keyboard shortcut showing over the video. Tooltips now only appear where a
  mouse can hover.

## 0.37.1 (2026-12-14)

### Fixed

- When Beyt is embedded in an app, the subtitles now move up out of the way of
  the control bar while it shows. Before, they stayed put and ran over the seek
  bar and the buttons.

## 0.37.0 (2026-12-14)

### Added

- The `Beyt` component takes an `initialPosition` option (seconds). An app that
  keeps its own watch history can start `initialFile` where the viewer left
  off. It wins over the position Beyt saved itself, and works even when
  "Resume where you left off" is off.

## 0.36.1 (2026-12-14)

### Changed

- The subtitle color choices are laid out in a tidy grid of five per row
  instead of wrapping unevenly.

## 0.36.0 (2026-12-14)

### Changed

- Subtitle colors are now picked from a row of ready-made colors (white, gray,
  cream, yellow, ice blue, cyan, green, orange and pink) instead of a color
  picker, in both the subtitle panel and the settings. Colors set with the old
  picker are kept until you choose a new one.

## 0.35.5 (2026-12-11)

### Fixed

- When an app embedding the `Beyt` component removes it (a page change, the
  browser's back button, its own close control), the video now stops and stops
  downloading, and the watch position is saved. Before, only Beyt's own back
  button did this, and the sound kept playing in the background.

## 0.31.0 (2026-11-22)

### Added

- Playback speed control in the player control bar, narrow menu, and right-click context menu, supporting 1×, 2×, 4× presets, common language-learning speed presets (0.5×, 0.75×, 1.25×, 1.5×), and customizable speed.
- Interactive Custom Speed Dialog with continuous slider (0.25×–4.0×), fine-tuning steppers (±0.05), quick preset chips, instant live video speed feedback, and quick reset to 1×.
- `PlayerFeatures` (alias `BeytFeatures`) configuration option in `BeytOptions` for developers embedding the `beyt` package, allowing selective hiding or displaying of any player control or feature (back button, title, lock, play/pause, time, seek bar, auto-pause, transcript, subtitles, playback speed, audio tracks, aspect ratio, file info, shortcuts, settings, fullscreen, subtitle overlays, word lookup, context menu, gestures, and up next cards). All features default to enabled for complete backward compatibility.
- Support playing A/52 (AC-3 / Dolby Digital) and E-AC-3 (Dolby Digital Plus) audio streams across platforms, including hardware decoding on Android.
- Allow selecting external `.a52` and `.ec3` audio files to play alongside video.
- Display normalized codec details for A/52 and E-AC-3 streams in the File Info dialog.

## 0.30.0 (2026-11-22)

### Added

- Developers using the Beyt npm package can now declare and customize theme and color options for the Beyt layer.
- The `<Beyt />` React component and `mountBeyt()` function accept a `color` option supporting 8 color palette presets (`blue`, `green`, `amber`, `cyan`, `indigo`, `pink`, `purple`, `teal`) and custom hex/RGB colors.
- All Beyt component styles, custom variables, and theme tokens are now declared within `@layer beyt`, enabling seamless integration with CSS cascade layers and conflict-free theme customization in host applications.
- Scoped `.beyt-layer` container styling prevents global theme variable leakage into host application stylesheets.

## 0.29.4 (2026-11-22)

### Fixed

- Resolve black screen on Android when opening media files from external apps or file managers.
- Support `content://` URIs when direct storage access is not granted or files cannot be opened by path directly.
- Handle `clipData`, `EXTRA_STREAM`, and `ACTION_SEND` intents on Android.
- Fallback from player loading screen to library on playback or open error.

## 0.29.3 (2026-11-21)

### Changed

- Prevent screen off on Android devices and desktop (Linux) when the player is in lock mode, even while playback is paused.
- In Android, back button/gesture does not navigate between bottom navigation tabs; it navigates backward through folder hierarchies and exits the app when pressed at the tab level.

## 0.29.2 (2026-11-21)

### Changed

- On Android devices, pressing the back button or back gesture now acts as a
  hierarchical back action across all screens, subfolders, tabs, panels, and
  dialogs instead of quitting the application.
- Folder browsing in the Library now maintains a navigation history stack,
  allowing back navigation through parent folders.
- Bottom navigation tabs in the Library now support back navigation to return
  to previously viewed tabs before exiting the app.
- Subtitle browser in the player now supports back navigation when exploring
  subdirectories.

## 0.29.1 (2026-11-13)

### Fixed

- Fixed an issue where the app launched into a black screen due to an invalid
  event name registration for external URL handling on desktop systems.
- Robust initialization error handling to ensure the player falls back to the
  library view if any background service or startup check fails.

## 0.29.0 (2026-11-13)

### Added

- Beyt now prompts to become your default video player after you have used the
  "Open with Beyt" option three times to play videos. You can set it as default
  with a single click or skip the message if you prefer.
- On Android, Beyt now registers as a video player so file managers and external
  apps can open video files directly in Beyt, and you can manage default app
  preferences from Android system settings.
- On desktop devices (Linux), Beyt registers its file associations with your
  desktop environment to handle video playback automatically when set as
  default.
- A new "Default video player" option in Settings lets you check your status or
  set Beyt as your default player at any time.

## 0.28.1 (2026-11-05)

### Fixed

- The Beyt package's type definitions no longer refer to a file outside the
  package, which made TypeScript projects that install it report an error.

### Changed

- The package can now be published to npm: it has a description, repository
  link and keywords, and its README explains how to use it in a web page.
  Installing it no longer pulls in React, PrimeReact, the icon font and the
  Persian font a second time, as they are already inside the package.

## 0.28.0 (2026-11-05)

### Added

- Apps that embed Beyt in the browser can now connect it to file servers such
  as FTP, SFTP, WebDAV or cloud storage. Their folders show up in the library
  under "Servers", and videos stream from there without being downloaded
  first. Because a web page can't speak FTP itself, the app's own server
  provides the connection; docs/BACKEND_API.md explains how.
- Beyt can also keep your watch history, series settings, app settings and
  saved words on a server, and hand the dictionary, subtitle matching,
  renaming and deleting to it. If the server can't be reached, Beyt keeps
  working from the browser's own storage.
- A ready-to-run example server in the `server/` folder connects Beyt to an
  FTP server and stores your history and words in a file. It is meant to be
  copied or adapted, and has its own tests.

## 0.27.2 (2026-11-05)

### Changed

- The browser package starts with 0.24 MB of code instead of 0.8 MB, because
  the settings load only when they are first opened. Development-only checks
  are no longer shipped in it.

## 0.27.1 (2026-11-05)

### Changed

- The Beyt package for the browser is about 70% smaller: 1.5 MB instead of
  4.6 MB, or 0.4 MB instead of 1.7 MB compressed. It carries one variable
  Vazirmatn font instead of nine files, only the modern icon font, and loads
  the light or dark theme only when it is shown.

## 0.27.0 (2026-11-05)

### Added

- Beyt now runs in a web browser as well as on the desktop and Android. Pick a
  video, or a whole folder, and the library, the two-track subtitles, the
  transcript, word saving, vocabulary and settings all work, with everything
  kept in the browser's own storage.
- Other apps can embed Beyt as a package: `import { Beyt, mountBeyt } from
  "beyt"` and `import "beyt/style.css"`. Build it with `pnpm build:lib`.

### Changed

- In the browser, subtitles come from SRT and WebVTT files next to the video.
  Subtitles inside the video, extra audio tracks, matching subtitles to the
  soundtrack, the offline dictionary, and renaming or trashing files need the
  desktop app.

## 0.26.1 (2026-11-05)

### Fixed

- On Android, the screen rotates again after the phone has been locked and
  unlocked. It used to stay stuck in the orientation of the lock screen.

## 0.26.0 (2026-11-05)

### Added

- Search the open folder in the library. Type in the new search box above
  the list to show only the folders and videos whose names contain every
  word you typed, ignoring upper and lower case. Press Esc to clear it.
- Sort the folder by name (A–Z or Z–A), by unwatched first, or by most
  watched first. Numbers in names sort naturally, so episode 2 comes
  before episode 10, and your choice is remembered.

## 0.25.0 (2026-10-18)

### Added

- Move the subtitles up or down by dragging them on the video, with the
  mouse or a finger. Each stack moves on its own: drag a bottom line to
  raise or lower the bottom subtitles, a top line for the top ones. A tap
  or click without moving still looks up the word, and a sideways swipe
  still goes to the next or previous line.
- Alt+↑ and Alt+↓ move the selected track's subtitles up or down a step,
  with a message showing the new distance from the edge. Both can be
  changed under Settings → Shortcuts.
- A "Distance from the top" setting under Settings → Subtitles, next to
  "Distance from the bottom". Both now go up to 40% of the screen in half
  steps, and the distance you drag to is saved there.

## 0.24.0 (2026-10-18)

### Added

- A light theme. Choose System, Light or Dark under Settings → General.
  System is the default and follows your desktop, switching as soon as it
  changes. The controls over the video stay dark in either theme, so they
  are still easy to read over the picture.

## 0.23.0 (2026-10-18)

### Added

- A new Best fit aspect ratio, which every video now opens in. When the
  video's shape is close to the screen's, such as a 16:9 video on a 16:10
  laptop, it fills the screen and cuts off only a thin edge instead of
  leaving black bars. When filling would cut off too much, such as a 4:3 or
  widescreen film, it shows the whole picture. It adjusts as you resize the
  window.

### Changed

- The aspect ratio you choose with Z or the menu now lasts until the next
  video opens instead of being remembered for the whole series.

## 0.22.3 (2026-10-18)

### Changed

- The aspect ratio list in the player no longer offers 1.85:1 and 2.35:1;
  it now has Original, 16:9, 4:3, Fill screen and Stretch. Videos saved with
  one of the removed shapes open in their original shape.

## 0.22.2 (2026-10-18)

### Changed

- In the library's Folder tab, the folder path stays pinned to the top while
  you scroll through a long folder, so the Up button and the steps back to
  parent folders are always in reach.

## 0.22.1 (2026-10-18)

### Fixed

- When a video picks up where you left off, the message no longer tells
  you to press Home, which meant nothing on a phone. It now has a
  Start over button that jumps back to the beginning, and the player's
  ⋯ menu has a Start over item too.

## 0.22.0 (2026-10-18)

### Added

- On phones and small windows, every menu and picker now opens as a sheet
  from the edge of the screen, like dialogs already do: the player's ⋯,
  audio track and aspect ratio menus, a video's ⋯ menu in the library (with
  the video's name at the top), and the choice lists, language list and
  colour picker in Settings and the subtitle panel. Rows are large enough to
  tap, a tap on the dimmed area or Back closes the sheet, and that tap no
  longer reaches whatever was underneath.

## 0.21.0 (2026-10-18)

### Added

- On Android, the word sheet has **Translate word** and **Translate line**
  buttons, and long-pressing a subtitle line offers **Translate line**. They
  open the Google Translate app's popup over Beyt, so words the offline
  dictionary doesn't know and whole sentences can be translated online, with
  no key or account. Without the app, translate.google.com opens in the
  browser instead.

### Changed

- On Android, buttons no longer show tooltips. A tap left them hanging over
  the screen, and phones have no pointer to hover with.

## 0.20.0 (2026-10-18)

### Added

- On small screens (a window under 640 px wide or 500 px tall, or a phone),
  dialogs and popups with actions open as sheets. They slide up from the
  bottom when the window is taller than wide, and in from the end edge (right
  in English, left in Persian) when it's wider than tall. This covers
  Keyboard shortcuts, File details, Match subtitles, the right-click menu (a
  long press on touch) and confirmations, and Settings on the desktop. Drag a
  sheet's header toward its edge to close it.
- In a small desktop window, tapping a subtitle word opens its translation
  in the same sheet as on Android, instead of a small popup over the word.
- Settings shows its sections as a row of tabs when it opens as a sheet.
- The Subtitles and Transcript panels rise from the bottom on narrow
  portrait screens.

### Fixed

- Dialogs and side panels play their open and close animation again. It
  looked for the dialog through a ref that wasn't set yet when the animation
  started.
- In Persian, the Subtitles and Transcript panels now sit on the sides they
  were meant for (Subtitles on the left, Transcript on the right) and slide
  in from those edges.

## 0.19.0 (2026-10-15)

### Added

- You can choose which audio track plays. The new headphones button in the
  player's control bar lists the video's audio tracks by language, title
  and channels (Stereo, 5.1), with a tick next to the one playing; on a
  phone it is under ⋯, and it is also in the right-click menu. Press # to
  move to the next track. The track you pick is remembered for the series,
  so the next episode starts in the same language.
- You can add an audio file to a video, such as a dub or a commentary kept
  next to it (MKA, MP3, M4A, AAC, AC3, DTS, FLAC, Ogg, Opus, WAV). Choose
  Add audio file… in the audio menu; Beyt switches to it right away, and
  loads it again whenever you reopen that video. Its language is read from
  the file name, like subtitle files (`Movie.fa.mka`). Added files can be
  removed from the same menu.
- Lines saved to Vocabulary while an added audio file plays take their
  audio clip from that file.

## 0.18.0 (2026-10-15)

### Added

- On Android, "Find the best match" now works: Beyt listens to the
  soundtrack with the phone's own audio decoders, so it can tell which
  subtitle file fits the video and by how much it needs shifting.

### Fixed

- On Android, "Add subtitle file" and "Find the best match" open a file
  browser that starts in the video's folder and shows only subtitle
  files. Android's own picker returned files Beyt couldn't open, so
  picking a subtitle there did nothing. To find the best match, tick the
  files to compare (or "Select all") and tap Compare.

## 0.17.1 (2026-10-15)

### Fixed

- The library header no longer slides up a little before it pins: it now
  stays completely still while the Recent, Library and Vocabulary lists
  scroll beneath it, and the scrollbar starts below it.

## 0.17.0 (2026-10-15)

### Added

- On Android, tapping a subtitle word opens its translation in a sheet
  instead of a small popup over the word. Holding the phone upright, the
  sheet rises from the bottom of the screen; turned sideways, it slides in
  as a drawer from the side, the right in English and the left in Persian,
  so the subtitles stay in view. Drag it back towards its edge, tap outside
  it, press Back or use its close button to dismiss it, and tap another
  word behind it to look that one up straight away.

## 0.16.2 (2026-10-15)

### Changed

- Words in the subtitles respond more clearly to the pointer. Hovering a
  word underlines it from the middle out over a soft tint, pressing it
  answers at once, and a word you look up fills with a blue highlight that
  drains away when its popup closes. The highlight is a little roomier, so
  words are easier to hit.
- Punctuation next to a word is no longer part of it: clicking "hello,"
  highlights and looks up just "hello".
- A blurred subtitle stays readable while you look up one of its words.

## 0.16.1 (2026-10-15)

### Changed

- On the Recent, Library and Vocabulary pages, the header with the Beyt
  wordmark and buttons now stays at the top while you scroll, so Settings
  is always within reach. The Settings button is also bigger and easier
  to tap.

## 0.16.0 (2026-10-15)

### Added

- You can lock the player so nothing you press or touch changes the video,
  handy when a child is watching or the phone is in your pocket. Tap the
  lock button at the top of the player, choose Lock controls from the
  right-click menu, or press Ctrl+L. While locked, the controls stay
  visible but dimmed, and keys, taps, swipes, scrolling, subtitle words and
  Android's Back button do nothing; each try shows "Controls locked" so you
  know why. To unlock, tap the lock button again, press Ctrl+L, or
  right-click and choose Unlock controls. Like other shortcuts, Ctrl+L can
  be changed in Settings.

## 0.15.0 (2026-10-15)

### Added

- On Android, Settings is now a full-screen page instead of a dialog. It
  opens on a list of sections, each with a short summary of what's in it;
  tap one to open it as its own page. The back arrow, Android's Back button
  and Escape go up one level at a time, from a section to the list and
  from the list back to where you were. The app's version is shown at the
  bottom of the list.

### Changed

- The settings on Android are laid out for a phone: related settings sit
  together in cards, drop-downs, sliders and text boxes use the full width
  under their label, and the − and + steppers are quieter. The subtitle
  preview stays at the top while you scroll through the subtitle settings,
  and clearing history, clearing the cache and resetting settings are now
  rows you tap (they still ask first). Keyboard shortcuts only appear in
  the list while a physical keyboard is connected.

## 0.14.4 (2026-10-15)

### Fixed

- The Pause after each line button and menu item no longer appear when
  no subtitle is loaded, since there are no lines to pause after. Pressing
  P without a subtitle now says to add one instead of switching on an
  auto-pause that never pauses.

## 0.14.3 (2026-10-15)

### Changed

- On Android, the Keyboard shortcuts button and menu items only appear
  while a physical keyboard is connected, over USB or Bluetooth. Plug one
  in and they show up straight away; unplug it and they go again.

## 0.14.2 (2026-10-15)

### Changed

- On Android, Beyt now runs full screen: the status bar and the navigation
  bar stay hidden, leaving the whole screen for your videos and subtitles.
  Swipe in from the top or bottom edge to show them for a moment.

## 0.14.1 (2026-10-15)

### Changed

- On Android, the library no longer shows the Open video and Open folder
  buttons at the top. Browse your phone's videos from the Library tab
  instead, which leaves more room for your videos.

## 0.14.0 (2026-10-15)

### Added

- On Android, the library's sections sit in a navigation bar at the bottom
  of the screen, within reach of your thumb. The active section is marked
  with a highlight that grows in as you tap it.

### Changed

- Continue watching has its own tab in the library, and it's the one that
  opens first. The Library tab holds the open folder, and opening a folder
  switches to it. Coming back from a video returns to the tab you left.
- The folder view is redesigned. A bar at the top shows where you are as a
  clickable path, with an Up button beside it. Subfolders are tiles
  you can scan at a glance, and the folders and videos each have a heading
  with how many there are.
- Switching tabs in the library slides the new tab in from the side you
  picked it from.

### Fixed

- The player's control bar fits narrow phone screens. Below tablet width
  its buttons are a little smaller, and the aspect ratio and fullscreen
  buttons move into the ⋯ menu.
- Dialogs, the word popup and menus fit short screens, such as a phone
  held sideways. Settings no longer scrolls inside a scrolling dialog,
  dialogs use less padding on small screens, and menus taller than the
  window scroll.

## 0.13.0 (2026-10-15)

### Added

- The picture's aspect ratio can be changed, on the desktop and on
  Android: the video's own shape, 16:9, 4:3, 1.85:1 or 2.35:1, Fill
  screen (zooms in until the black bars are gone, cropping the edges) or
  Stretch. Pick one from the new button in the control bar or the player's
  right-click menu, or press Z to step through them. The choice is
  remembered for the rest of the series.

### Changed

- On Android, the control bar no longer shows the fullscreen button: the
  player already fills the phone's screen.

### Fixed

- On Android, the file details dialog shows the video's streams, frame
  rate, duration and hash. It only showed an error, because it read them
  with ffprobe, which phones don't have; Android's own media library reads
  them now.

## 0.12.2 (2026-10-15)

### Fixed

- On Android, the library shows video thumbnails. They were made with
  ffmpeg, which phones don't have; Android's own decoders make them now.

## 0.12.1 (2026-10-15)

### Fixed

- On Android, brightness is the screen's brightness from 1 to 100%, like
  the phone's own slider, and starts from where the screen already is. It
  used the desktop's video-picture scale (50–115%) instead. Leaving Beyt
  hands brightness back to the phone.
- On Android, a long press on the video plays at 2× without also opening
  the player menu.
- On Android, the last frame of a video no longer shows around the library
  after leaving it.

## 0.12.0 (2026-10-15)

### Added

- Touch gestures while a video plays, the ones phone video players share:
  tap to show or hide the controls; double-tap the left or right third to
  seek back or forward by the seek step (keep tapping to go further) and
  the middle to pause; swipe up or down on the start half for brightness and
  on the end half for volume; drag sideways to scrub, with the time shown;
  press and hold to play at 2× until you let go. Swiping sideways on a
  subtitle line moves to the previous or next line. Mouse and keyboard work
  as before.

### Changed

- On a phone, the library lists videos as rows with a small thumbnail
  beside the name, so several fit on screen, and the open buttons sit side
  by side. On touch screens each video's ⋯ button always shows (it only
  appeared on hover, so renaming and moving to the Trash were out of
  reach), and the keyboard-shortcuts button is hidden.
- The page no longer zooms with a pinch.

## 0.11.2 (2026-10-15)

### Changed

- Beyt has its own icon: the بیت wordmark over two subtitle lines, on
  Android (with adaptive and themed versions) and on the desktop. The old
  desktop icon showed empty boxes, since it was drawn with a font that has
  no Persian letters. `scripts/make-icons.sh` renders all of them from
  `src-tauri/icons/design/`.

## 0.11.1 (2026-10-15)

### Fixed

- Android's Back button closed Beyt from anywhere, including right after
  coming back from the file-access screen. It now does what Esc does on the
  desktop: it closes a dialog or popup, or leaves a video for the library.
  In the library it puts Beyt in the background, still open.
- On Android, videos showed a black picture, and the top of the library ran
  under the status bar.

## 0.11.0 (2026-10-15)

### Added

- Videos play on Android. Beyt uses Android's own video player (Media3
  ExoPlayer, with hardware decoding) under the subtitles, so MKV, MP4 and
  WebM files play with both subtitle tracks on top. Pause, seeking, speed,
  volume, mute and resuming where you stopped work as on the desktop, and the
  screen stays on while a video plays. Brightness sets the screen's
  brightness for Beyt.
- On Android, **Open video** and **Open folder** browse the phone's storage
  in the library. The first time, Beyt asks for access to all files, which it
  needs to find the subtitle files next to a video.

### Not yet on Android

- Subtitles inside the video file, thumbnails, subtitle matching and the
  screenshot and audio clip of saved words: these use ffmpeg, which Android
  doesn't have. Subtitle files next to the video work.

## 0.10.0 (2026-10-15)

### Added

- Groundwork for an Android version. `nix develop .#android` provides the
  Android SDK, NDK, Java and Rust for Android, and
  `scripts/build-android.sh` builds a release APK (or an App Bundle with
  `--aab`). It builds for arm64 only, since every extra ABI adds another
  copy of the native library, and optimises the Rust code for size.
  Release builds shrink unused code and resources (about 13 MB) and are
  signed with the key in `gen/android/keystore.properties`, or with the
  local debug key when there is none, so they can be installed for testing.
- On Android the library, subtitles, dictionary and vocabulary work, but
  videos don't play yet: the desktop player draws mpv into GTK, and Android
  needs a video surface of its own. Moving to the Trash, showing a file in
  its folder and the ffmpeg-based features (embedded subtitles, thumbnails,
  subtitle matching, audio clips) aren't available there either.

### Changed

- The app is now built as a library (`beyt_lib`) with a small desktop
  launcher, as Android loads apps as shared libraries. GTK, WebKitGTK, mpv
  and D-Bus are only linked on Linux desktops.

## 0.9.0 (2026-10-15)

### Added

- Beyt fits any window size, from a narrow tiled window to fullscreen on a
  4K screen.
- Subtitles scale with the window, the way mpv scales them with the video.
  The sizes in settings are for a 1280×720 window. At 1080p fullscreen,
  subtitles are 1.5 times that size; in a small window they shrink, but
  never below 0.6 times.
- On narrow windows, File info, Shortcuts and Settings move from the
  control bar into a ⋯ menu.
- On narrow windows, the Settings sections become a scrolling row of tabs
  above the page.

### Changed

- On narrow windows the library, player bars, Up next card and File info
  use smaller margins. On very wide screens the library uses more of the
  width.
- The window can't be made smaller than 480×320.

## 0.8.0 (2026-10-15)

### Added

- Install the offline dictionary from inside Beyt. Clicking a subtitle word
  before it's installed shows an **Install dictionary** button in the word
  popup instead of an error; the popup shows the download's progress and
  looks the word up as soon as it's ready, with no restart. Settings →
  Learning has the same button, and **Update** to fetch the latest
  Wiktionary entries later. The download is about 13 MB, and the dictionary
  in use stays in place until the new one is complete.

### Fixed

- `scripts/build-dictionary.sh` failed inside `nix develop` with a glibc
  error from curl. The dev shell now has its own curl.

## 0.7.2 (2026-10-14)

### Fixed

- Clicking the timeline seeks on the first click. Before, a click was
  sometimes ignored after dragging the handle and letting go off the bar.
  The timeline now has a taller hit area, can be dragged from anywhere on it
  and shows the time under the pointer.

## 0.7.1 (2026-10-14)

### Changed

- The open folder's videos are cards with thumbnails, like Continue
  watching, instead of a list. Its subfolders and Up sit above them as a
  row of buttons.
- Popup and right-click menus use Beyt's own dark colours, with padding,
  rounded rows and a clear hover. Move to Trash is shown in red.

### Fixed

- The ⋯ menu on library videos lost its row padding and hover highlight.
- Persian file names under a card lined up on the wrong side in the English
  interface (and English names in the Persian one).

## 0.7.0 (2026-10-14)

### Added

- Thumbnails in the library. Continue watching cards show the frame where
  you stopped, and folder rows show a small one, both with a progress bar
  along the bottom edge. Thumbnails are made with ffmpeg in the background
  and cached.
- Actions on videos in the library, from the ⋯ button, a right-click or the
  keyboard: Rename (F2), Show in folder, Remove from Continue watching and
  Move to Trash (Delete). Folder rows also show rename and trash buttons on
  hover.
- Renaming edits the name in place and keeps the extension. Subtitle files
  with the same name (`Movie.fa.srt` for `Movie.mkv`) are renamed with it,
  and the watch position, added subtitles and saved words follow the new
  name. Beyt won't overwrite a file that already has the new name.
- Move to Trash asks first and can take the video's subtitle files along.
  Files go to the desktop's Trash, not deleted. Removing a video from
  Continue watching and moving it to the Trash both offer Undo for a few
  seconds.

## 0.6.0 (2026-10-14)

### Added

- Scroll over the right edge of the video to change the volume (the left
  edge in Persian), the way the opposite edge already sets the brightness.
  It shows the same level indicator as the volume keys.

### Changed

- The Transcript button, its right-click menu entry and its shortcut (R)
  only appear when a text subtitle is on. Turning off or removing the last
  one closes the transcript instead of leaving an empty drawer.

## 0.5.0 (2026-10-14)

### Added

- Screen brightness control. On laptops it sets the screen's backlight
  (through logind, so no root or extra setup is needed). On external
  monitors, which have no backlight Beyt can reach, it changes the
  picture's brightness instead, from 50% to 115%. Change it with
  Shift+↑ / Shift+↓ (rebindable), by scrolling over the left edge of the
  video (the right edge in Persian), or with the slider in Settings →
  Playback. The backlight stays where you leave it after Beyt closes.

### Changed

- Volume and mute no longer stack up toasts while a key is held. A small
  indicator under the title bar shows the level, updates in place, and
  fades out shortly after the last press. Brightness uses it too.

## 0.4.3 (2026-10-13)

### Fixed

- Dialogs (Settings, Keyboard shortcuts, File details, Match subtitles), the
  Subtitles and Transcript side panels, popups (dropdowns, color pickers,
  confirmations, the word popup and the right-click menu) and toasts no
  longer flicker as they open and close. WebKitGTK 2.54 drew a stale frame
  where a CSS transition ended: the page without the overlay right after it
  opened, or the whole overlay right after it closed.

### Changed

- Dialogs now fade and rise in smoothly, and fade out together with the dim
  behind them. Side panels slide in and out, popups unfold and fade, and
  toasts rise in and fold away as the ones below move up, all on the same
  smooth timing. The motion is skipped when the system asks for reduced
  motion.

## 0.4.2 (2026-10-13)

### Fixed

- Clicking a subtitle word whose part of speech has no translation (an
  abbreviation, for example) no longer fails with an error.
- The word popup opens above the clicked word and stays inside the window.
  It used to open below the subtitle and grow off the bottom of the screen
  once the dictionary results loaded.
- The word popup now names every part of speech the offline dictionary uses
  (pronoun, preposition, interjection, suffix and so on) in English and
  Persian, not just nouns, verbs, adjectives and adverbs.

## 0.4.1 (2026-10-12)

### Fixed

- An error while drawing the interface no longer leaves a frozen window that
  ignores every key and click. Beyt shows what went wrong with a Reload
  button, and reloading reopens the video where it was.
- If WebKit's page process crashes or is killed, Beyt reloads the page instead
  of leaving the window blank.
- Pressing Escape to close a word's dictionary popup no longer also stops the
  video and goes back to the library.
- Playback commands (pause, seek, speed, volume, subtitle track) no longer run
  mpv on the thread that draws the video, which mpv warns can stall playback.

### Added

- When started from the desktop, Beyt writes errors to
  `~/.local/share/app.beyt.player/beyt.log` (the previous run's log is kept as
  `beyt.log.old`), including errors from the interface.

## 0.4.0 (2026-10-12)

### Added

- A right-click menu of Beyt's own replaces the webview's browser menu (Back,
  Reload, Inspect Element). On the video it offers play or pause, replay line,
  auto-pause, a speed submenu, the panels, fullscreen, shortcuts, settings and
  back to the library, each with its keyboard shortcut. Right-click a subtitle
  line to play it from the start, copy it or save it to your vocabulary, and
  a word to look it up. In the library it offers shortcuts, settings,
  fullscreen and quit.
- Text fields keep the usual cut, copy and paste menu. In development builds,
  Shift+right-click still opens the webview's menu for Inspect Element.

## 0.3.0 (2026-10-12)

### Added

- File details (I, or the info button) replaces the old info overlay: video
  codec, profile, resolution, frame rate, bit depth and HDR; every audio
  track; embedded subtitles; and the release name, exact duration, size and
  OpenSubtitles hash for finding subtitles by hand
- "Find the best match" in the Subtitles panel ranks several subtitle files
  against the video's audio, reporting each as in sync, fitting with an
  offset (applied when used), drifting from a different frame rate, or not
  matching; results are cached

### Fixed

- Keys pressed inside a dialog no longer reach the player, so Escape closes
  a dialog without also leaving the video

## 0.2.0 (2026-10-11)

First tagged release: milestones 0–2 of the design doc.

### Playback and subtitles

- mpv video under a transparent Tauri webview in one window, working on
  Wayland (tested on niri) with VA-API hardware decoding
- Two or more subtitle tracks at once: sidecar files found by name, embedded
  text tracks extracted in the background and cached, picture-based tracks
  (PGS, VobSub) drawn by mpv
- Encoding detection (Windows-1256 Persian files), Persian letter forms and
  flipped punctuation fixed
- Per-track position, display mode (show, blur, hide), size, color,
  background box and timing offset, saved per series
- Subtitle files added by hand are remembered per video and can be removed

### Library

- Continue-watching cards, folder browser with watched marks, resume
  position, and an "Up next" card for the next episode

### Learning

- Word popup with an offline English ↔ Persian dictionary built from
  Wiktionary (CC BY-SA), with base-form matching
- Line navigation, replay, auto-pause after each line, transcript drawer
- Vocabulary: save a word or a line with a screenshot and an audio clip
- Anki export through AnkiConnect, and CSV export with media

### App

- English and Persian interface with full right-to-left layout
- Settings dialog; every shortcut can be changed, and `?` lists them all
- Nix flake package with a desktop entry; licensed GPL-3.0-or-later

### Not yet

- `.apkg` export
- Milestone 3: OpenSubtitles download, automatic sync (alass), online
  translation and LLM explanations
- Milestone 4: AI-made subtitles through cloud APIs
- Testing on X11 and on other GPUs
