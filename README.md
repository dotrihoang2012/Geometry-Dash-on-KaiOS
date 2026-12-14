# Geometry Dash on KaiOS

An HTML5 Canvas (ES5) port of **Geometry Dash** built specifically for **KaiOS** feature phones and low-RAM devices (320×240 landscape & 4 screen orientations), with full keyboard/D-pad, numpad, and mouse support.

## Features

- **22 Official Levels + The Tower**
  - All 22 main levels from *Stereo Madness* through *Dash*, plus *The Tower* platformer hub.
  - Normal Mode and **Practice Mode** with checkpoints (`4` / `Z` to place, `6` / `X` to remove) and practice music sync option.
- **Game Modes & Mechanics**
  - Cube, Ship, Ball, UFO, Wave, Robot, and Spider modes.
  - Gravity, speed, size (mini), mirror, and dual portals; jump pads, jump rings/orbs, slopes, breakables, moving/color/alpha/pulse/toggle/camera triggers, and shaders/visual effects.
- **Online Levels & Creator Hub**
  - Search online Geometry Dash levels by name or numeric Level ID, browse Featured, Trending, Most Liked, Most Downloaded, Daily, Weekly, Awarded, Map Packs, and Gauntlets.
  - Account login & profile viewer, Quests, Leaderboards, Level Editor & My Levels.
  - **Vault of Secrets** (50 Diamonds), **The Keymaster** & **Treasure Room** (5 Demon Keys, +1 Demon Key per 500 Mana Orbs) with chest unlock animations.
- **Character Customization & Progression**
  - **Garage** (Character Select): icons across all vehicle categories, Primary / Secondary / Glow colors, Shards of Power, and achievement unlocks.
  - **The Shop** (42 store items + Shopkeeper secret dialog) and **Daily Chests**.
  - Persistent progress saved to `localStorage` with KaiOS SD card (`device-storage:sdcard`) backup.
- **Optimized for KaiOS**
  - Strictly ES5-compatible JavaScript with zero external runtime frameworks.
  - Lazy-loaded per-level data, sprite sheets, and audio.
  - Configurable **Texture Quality** (`Low` / `Medium` / `High` / `Auto`) and **Low Detail Mode** for smooth framerates on 256–512 MB RAM devices.

## Controls

| Action | KaiOS / D-Pad | Desktop Keyboard | Mouse |
| --- | --- | --- | --- |
| Jump / Confirm / Hold | `OK` / `5` | `Enter` / `Space` / `5` | Left Click |
| Navigate Menus | D-Pad Arrows | Arrow Keys | Click / Scroll |
| Back / Pause | `SoftRight` / `Backspace` | `Esc` / `Backspace` | Back Button |
| Place Checkpoint (Practice) | `4` | `Z` / `4` | — |
| Remove Checkpoint (Practice) | `6` | `X` / `6` | — |

> Screen orientation (`Landscape 1/2`, `Portrait 1/2`) can be changed in **Settings → Graphics**, which automatically remaps D-pad directions.

## Project Structure

```text
Geo/
├── index.html          # Development entry point (loads modular scripts)
├── manifest.webapp     # KaiOS privileged app manifest
├── css/                # Stylesheets
├── icons/              # KaiOS launcher icons (56 / 112 / 128 px)
├── js/
│   ├── core/           # Polyfills, constants, game loop, audio, input, renderer, assets, storage
│   ├── game/           # GameManager, LevelManager, physics, camera, GD online API
│   ├── modes/          # Cube, Ship, Ball, UFO, Wave, Robot, Spider physics & logic
│   ├── ui/             # Menus (Home, Level Select, Garage, Shop, Creator, Vault, Editor, etc.)
│   └── levels/         # Official level metadata & ID maps
├── assets/             # Sprites, atlases, lazy-loaded level scripts, music, SFX
├── tools/              # Build scripts (build_kaios.py), dev server, asset/atlas generators
└── dist-kaios/         # Packaged KaiOS bundle (single merged js/geo.js + assets)
```

## Build & Run

### 1. Local Development Server
```bash
python tools/dev_server.py
```
Then open `http://127.0.0.1:8080/index.html` (source) or `http://127.0.0.1:8080/dist-kaios/index.html` (KaiOS bundle) in a browser.

### 2. Build KaiOS Package (`dist-kaios/`)
```bash
python tools/build_kaios.py
```
This bundles all ES5 source modules and atlases into `dist-kaios/js/geo.js` and copies the required assets into `dist-kaios/`, ready to sideload onto KaiOS (via WebIDE / `gdeploy` / OmniSD).

## Disclaimer

This is an unofficial project built for preservation purposes on KaiOS devices. **Geometry Dash** and all original game assets, music, and trademarks belong to **RobTop Games AB** and their respective owners.
