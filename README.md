# Steam Roulette

> **English** | [Русский](README.ru.md)

A lightweight, Valve-styled Steam Library roulette plugin for [Millennium](https://steambrew.app/) that helps you finally play the games gathering dust in your backlog — plus a clean single-file Windows installer.

![Steam Roulette animated preview placeholder](docs/assets/demo-placeholder.gif)
*(Placeholder preview animation — replace `docs/assets/demo-placeholder.gif` with your own Steam capture anytime.)*

---

## Features

- **Native Valve look + Steam menu & Settings integration** — sits neatly in the Steam Library sidebar header right next to the Collections button, adds a **Steam Roulette** entry in the top-left **Steam** menu, and includes a dedicated **Steam Roulette** page inside **Steam → Settings** (with an option to hide the sidebar button and open the roulette anytime).
- **Smooth decelerating cover tape** — GPU-composited horizontal strip of your real 600×900 Steam library covers with organic slowdown, exact DOM-measured landing, compact dropdown filters, winner spotlight card (with Steam review rating badge), **Play / Install**, **Store** page link, **Spin again**, and one-click **Exclude from roulette**.
- **Smart filters (games only)** — automatically excludes DLC, software, tools, soundtracks, demos, videos, non-Steam shortcuts, hidden games, and unreleased titles:
  - **Never played** (`0 min` playtime and never launched)
  - **< 2 hours**
  - **All**
- **Shovelware / giveaway filter (100% local)** — filter by Steam review score (**Any**, **Positive+**, **Very Positive+**) using Steam's local review metadata, scope spins to a specific **Steam Collection** (e.g. Favorites), or banish individual titles with a personal **Exclude** blacklist (resettable anytime).
- **Optional toggles** — *Hide Free-to-Play (F2P)*, *Include Family Sharing* (off by default), and *Include hidden games* (off by default).
- **Backlog counter** — *"Out of N games, you haven't launched M"*.
- **Quiet toggleable click sounds** — synthesized locally via Web Audio API (no external sound files), muteable with one click.
- **English & Russian UI** — follows your Steam client language automatically with an instant `EN / RU` switcher.

---

## Privacy & Security

Steam Roulette is **100% local**:

- **No Steam Web API keys** required.
- **Never reads** Steam auth tokens, cookies, passwords, or private account files.
- **Sends zero data** anywhere and runs **no backend servers**.
- Reads your library directly from Steam's own in-memory UI stores (`appStore` / `collectionStore`).

> **Note on Free-to-Play games:** Without querying external Steam Web APIs, Steam's local client does not expose a strict "paid vs. free" license flag. If you added F2P games to your library, you can enable the built-in **Hide Free-to-Play (F2P)** toggle (filters by Steam's Free to Play store tag).

---

## Installation (Windows)

### Option 1: One-window Installer (`SteamRoulette-Setup.exe`)

![Steam Roulette Windows Installer](docs/assets/installer.png)

1. Download `SteamRoulette-Setup.exe` from the [Releases](https://github.com/rxen11/steam-roulette/releases/latest) page.
2. Review what will be installed and check the consent box.
3. Click **Install**.

#### What the installer actually does (full transparency)

- **Without your consent, it does nothing.**
- **If Millennium is not installed yet:**
  - Explains in plain language that **Millennium** is a third-party open-source mod for the Steam desktop client (**not made by Valve**, MIT licensed).
  - Downloads the latest **stable** release (`releases/latest`, never betas) **exclusively** from official [`SteamClientHomebrew/Millennium`](https://github.com/SteamClientHomebrew/Millennium/releases) GitHub Releases. The installer does **not** bundle a copy of Millennium inside itself.
  - Verifies **SHA-256** against both the GitHub Release API digest and the official `.sha256` file, checks the **exact archive file list** (aborts without extracting if anything unexpected or missing is found), and verifies Windows **Authenticode signatures** via `WinVerifyTrust`.
  - **Last verified Millennium version:** `v3.10.0`. If a newer stable version is released on GitHub, the installer warns you and lets you choose whether to continue.
  - Note: on Windows, Millennium checks for and applies its own stable updates automatically by default (configurable inside Steam → **Millennium → Settings**).
- **If Millennium is already installed:**
  - Leaves Millennium completely untouched (never updates or overwrites it) and installs **only** `steam-roulette.star`.
- **Steam process handling:** only closes Steam after asking for your confirmation first.
- **Permissions & antivirus:** never asks for Administrator privileges unless your Steam folder actually denies write access (`asInvoker` manifest). Never touches or asks you to disable antivirus software.
- **Auto-enabled:** registers `"steam-roulette"` in `%STEAM%\millennium\config\config.json` without touching your other plugins or themes — ready immediately on next Steam launch.

> **About Windows SmartScreen:** Open-source binaries built in GitHub Actions may initially trigger an "Unknown publisher" warning until signed via [SignPath Foundation](https://signpath.org/) or recognized by SmartScreen. Every release includes `SHA256SUMS.txt`, GitHub Build Provenance Attestations, and the standalone `steam-roulette.star` file for manual installation.

### Option 2: Manual install (if you already have Millennium v3+)

1. Download `steam-roulette.star` from [Releases](https://github.com/rxen11/steam-roulette/releases/latest).
2. Copy it to `%STEAM%\millennium\plugins\steam-roulette.star` (typically `C:\Program Files (x86)\Steam\millennium\plugins\`).
3. Open Steam → **Steam → Millennium → Plugins**, enable **Steam Roulette**, and restart Steam.

---

## Uninstallation

Run `SteamRoulette-Setup.exe` again and click **Uninstall**:

- Always removes `steam-roulette.star` and removes `"steam-roulette"` from `millennium\config\config.json` (leaving all other plugins and settings intact).
- Offers an optional checkbox to **also uninstall Millennium** — **only** if Millennium was installed by this setup and you explicitly agree (and warns if you installed other plugins or themes since then).
- Or manually delete `%STEAM%\millennium\plugins\steam-roulette.star` and use the official [Millennium Installer](https://github.com/SteamClientHomebrew/Installer/releases/latest) if you also want to remove Millennium.

---

## Screenshots

| Steam Library & Roulette | Winner Card |
| :---: | :---: |
| ![Steam Roulette modal](docs/assets/roulette-modal.png) | ![Steam Roulette winner card](docs/assets/roulette-winner.png) |

---

## Building from Source

### Prerequisites
- Node.js 22+ (for the Starlight TypeScript plugin)
- Rust stable toolchain (for the Windows single-file installer)

### 1. Build & test the plugin

```powershell
cd plugin
npm install
npm run typecheck
npm test
npm run build
# Output: plugin/dist/steam-roulette.star
```

### 2. Test & build the Windows installer

```powershell
cd installer
cargo test
cargo build --release
# Output: installer/target/release/SteamRoulette-Setup.exe
```

---

## License

MIT License — see [LICENSE](LICENSE).

Millennium is an independent open-source project by [SteamClientHomebrew](https://github.com/SteamClientHomebrew/Millennium) licensed under the MIT License. Steam and Valve are trademarks of Valve Corporation; Steam Roulette is not affiliated with Valve.
