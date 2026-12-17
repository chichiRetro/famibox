<p align="center">
  <img src="docs/images/logo.png" alt="FAMIBOX" width="520">
</p>

<p align="center">
  <b>Famicom music, played on a music box.</b><br>
  Load NES / Famicom NSF files directly and hear them auto-arranged for a music box — melody, rhythm and harmony kept as in the original. Play it, or export WAV / MIDI.
</p>

<p align="center">
  <a href="../../releases/latest"><img alt="Download" src="https://img.shields.io/badge/download-Windows%20%7C%20Mac-b8202e?style=flat-square"></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11%20%7C%20macOS-c9a24c?style=flat-square">
  <img alt="No install" src="https://img.shields.io/badge/install-not%20required-2a211c?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-8e6e2a?style=flat-square">
</p>

<p align="center"><a href="README.md">日本語</a> ・ <b>English</b></p>

<p align="center">
  <img src="docs/images/welcome.png" alt="Famibox start screen" width="860">
</p>

---

## Features

| | |
|---|---|
| 🎵 **Plays NSF as is** | Reads `.nsf` and Zophar-style `.zip` without unpacking. Add whole folders, or drag & drop. |
| 🎼 **Faithful auto-arrangement** | Every note of Pulse 1, Pulse 2 and Triangle is kept, **at its original time**, and moved onto the music box. |
| 🔔 **One note, one strike** | A 24-sample music box with natural metallic overtones and decay. |
| 📋 **Track names** | Shows titles from the `.m3u` inside the ZIP. ★ marks melodic tracks; percussion-only tracks are flagged. |
| 💾 **WAV / MIDI export** | WAV (48 kHz, 16-bit, stereo) and MIDI, with speed, transpose and arrangement applied. |
| 🪟 **Famicom-style UI** | Pixel art, CRT-style screen, borderless window on Windows. |

## Screenshots

<p align="center">
  <img src="docs/images/player.png" alt="Player: library, cover and track list" width="860"><br>
  <sub>Library on the left, cover and export in the middle, track list on the right. Click a track number to play.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/arrange.png" alt="Tone and arrangement"></td>
    <td width="50%"><img src="docs/images/stage.gif" alt="Performance view"></td>
  </tr>
  <tr>
    <td><sub><b>Tone & arrangement</b>: timbre, mode, lead voice, transpose, accompaniment and reverb — with a breakdown of what was played from the original.</sub></td>
    <td><sub><b>Performance view</b> (press F): notes fall onto the comb. Gold is the melody, blue the accompaniment and bass.</sub></td>
  </tr>
</table>

> The covers in these screenshots are pixel folios drawn by Famibox. In use it can show images from the ZIP or Libretro box art (can be turned off).

## Download

Get it from [**Releases**](../../releases/latest). No installation needed.

| | File | How to start |
|---|---|---|
| **Windows** 10 / 11 (64-bit) | `Famibox-3.0-Windows.zip` | Unzip and run `Famibox.exe`. Needs the Microsoft Edge WebView2 Runtime (built into Windows 11). |
| **Mac** | `Famibox-3.0-Mac.zip` | Move `Famibox.app` to Applications. First launch: right-click → Open. Runs in its own Chrome / Edge / Brave window. |

The apps are unsigned. If Windows SmartScreen appears, choose "More info" → "Run anyway".

> **No game music is included.** Use your own NSF files.

## How to use

1. On the start screen, press **FILE** (NSF / ZIP) or **FOLDER** on the controller.
2. Click a track number on the right to play. ★ = recommended.
3. Fine-tune in the **Tone & arrangement** tab (top right).
4. Pick **WAV** or **MIDI** under the cover and press ⬇ to export.

| Key | Action |
|---|---|
| `Space` | Play / pause |
| `←` `→` | Seek 5 s |
| `F` | Performance view |
| `Esc` | Back |

## How the arrangement works

```mermaid
flowchart LR
  A[NSF] --> B[6502 / APU emulation<br>sampled every frame]
  B --> C[Notes<br>Pulse 1・2 / Triangle]
  C --> D{Mode}
  D -- Standard --> E[Every note at its original time<br>register and volume per voice]
  D -- Simple --> F[Fewer echoes, fast notes and clashes]
  E --> G[Music box<br>24 samples + reverb]
  F --> G
  G --> H[Play / WAV / MIDI]
```

**Standard** mode never drops a note. The music-box character comes from:

- **Timbre** — Wood, Classic or Crystal.
- **Register** — each voice is moved by octaves onto the comb: melody around F5, bass around E3.
- **Volume** — melody 0.84, bass 0.48, accompaniment 0.40, echo 0.26.

A pulse-wave **echo** is a note the other pulse played 4–24 frames earlier, louder, at the same pitch, with the same delay recurring within ±3 s. Standard keeps it quietly; **Simple** removes it.

**Not supported:** noise, DPCM and some expansion chips (FDS, N163…). VRC6 and MMC5 pulse / saw channels are read.

## Build from source

Only Python 3 is needed (no npm).

```bash
python src/build.py          # → dist/Famibox/Famibox.html (a single file that runs in a browser)
```

**Windows (borderless EXE)**: put the WebView2 SDK's `Microsoft.Web.WebView2.Core.dll`, `.WinForms.dll` and `WebView2Loader.dll` (x64) into `windows/` and run `windows/build.bat` (uses the .NET Framework 4 `csc.exe`).

**Mac**: `mac/make-app.sh` builds `dist/Famibox.app`.

| File | Role |
|---|---|
| `src/worker.js` | Frame-by-frame NSF analysis into notes; picks recommended tracks |
| `src/music.js` | `arrange()`, echo detection, music box voice and reverb, WAV / MIDI export |
| `src/library.js` | ZIP / M3U reading, de-duplication, storage, cover lookup |
| `src/app.js` `src/actions.js` | UI |
| `src/core.js` | NSF emulator (@xromdev/nsf 0.1.0, MIT) |

## Credits

- Music box samples: FluidR3 GM (Frank Wen) / MIDI.js Soundfonts (gleitz) — CC BY 3.0. Changes are listed in [`src/CREDITS.txt`](src/CREDITS.txt).
- NSF emulator: @xromdev/nsf 0.1.0 — MIT.
- Fonts: DotGothic16, Press Start 2P — SIL Open Font License 1.1.
- Title matching: libretro-database; covers: libretro-thumbnails / Arcade Artwork (covers belong to their owners).
- Background, logo, icon and controller art generated with Google Gemini.
- Windows build: Microsoft Edge WebView2 SDK.

## License

Famibox's code is under the [MIT License](LICENSE). The sound bank, NSF emulator and fonts keep their own licenses.

Famicom and NES are trademarks of Nintendo. Famibox is not affiliated with Nintendo or any game publisher.
