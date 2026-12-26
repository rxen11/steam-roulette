<div align="center">

<img src="docs/assets/logo.png" width="84" height="84" alt="Steam Roulette" />

# Steam Roulette

**Spin your unplayed Steam backlog — right inside the Steam Library.**  
100% local [Millennium](https://steambrew.app/) plugin styled like Valve's native client + a clean single-file Windows installer.

<p>
  <a href="https://github.com/rxen11/steam-roulette/releases/latest">
    <img src="https://img.shields.io/github/v/release/rxen11/steam-roulette?style=flat-square&color=e2a248&labelColor=181a1f" alt="Latest Release" />
  </a>
  <a href="https://github.com/rxen11/steam-roulette/releases">
    <img src="https://img.shields.io/github/downloads/rxen11/steam-roulette/total?style=flat-square&color=1a9fff&labelColor=181a1f" alt="Downloads" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-76c68c?style=flat-square&labelColor=181a1f" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Windows-10%20%2F%2011-0078d4?style=flat-square&labelColor=181a1f" alt="Windows 10 / 11" />
  <img src="https://img.shields.io/badge/telemetry-none%20%E2%80%A2%20100%25%20local-76c68c?style=flat-square&labelColor=181a1f" alt="100% Local" />
</p>

<p>
  <strong>English</strong> ·
  <a href="#русская-версия">Русский</a> ·
  <a href="#features">Features</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#privacy--security">Privacy</a> ·
  <a href="#screenshots">Screenshots</a>
</p>

<br />

<img src="docs/assets/demo.gif" alt="Steam Roulette live demo" width="700" />

</div>

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Native Steam Integration</strong><br />
      Matches Steam's 32×32 sidebar button right next to <em>Collections</em>, adds a <strong>Steam Roulette</strong> entry in the top-left <strong>Steam</strong> menu, and adds a settings tab inside <strong>Steam → Settings</strong> (including an option to hide the sidebar button).
    </td>
    <td width="50%" valign="top">
      <strong>Smooth Cover Tape &amp; Winner Card</strong><br />
      GPU-composited horizontal strip of your real 600×900 library covers with organic slowdown, exact needle landing, quiet toggleable Web Audio ticks, <strong>Play / Install</strong>, <strong>Store</strong> page link, and <strong>Spin again</strong>.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Backlog &amp; Giveaway Shovelware Filters</strong><br />
      Strictly <strong>games only</strong> (excludes DLC, tools, software, soundtracks, demos, videos, shortcuts, hidden &amp; unreleased titles). Compact dropdowns for <strong>Never played</strong> / <strong>&lt; 2 hours</strong> / <strong>All</strong>, local Steam review filters (<strong>Any</strong> / <strong>Positive+</strong> / <strong>Very Positive+</strong>), <strong>Steam Collections</strong>, one-click <strong>Exclude</strong> blacklist, plus <em>Hide F2P</em> &amp; <em>Family Sharing</em> toggles.
    </td>
    <td width="50%" valign="top">
      <strong>Clean Single-File Windows Installer</strong><br />
      One window, one consent checkbox, one button. Downloads official Millennium only if needed (never bundled inside the <code>.exe</code>), verifies SHA-256, exact archive manifest, and Windows Authenticode signatures, and cleanly uninstalls anytime.
    </td>
  </tr>
</table>

- **Backlog counter** — *"Out of N games, you haven't launched M"*.
- **English & Russian UI** — auto-detects your Steam client language with an instant `EN / RU` switcher.

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/roulette-modal.png" alt="Steam Roulette modal in Steam Library" /><br />
      <sub><b>Roulette Modal</b> — compact dropdown filters &amp; backlog counter</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/roulette-winner.png" alt="Steam Roulette winner card" /><br />
      <sub><b>Winner Spotlight</b> — Play/Install, Store page, review score &amp; exclude</sub>
    </td>
  </tr>
</table>

---

## Privacy & Security

Steam Roulette runs **100% locally** inside your Steam client.

| What it reads locally | What it NEVER touches |
| :--- | :--- |
| In-memory Steam Library list (`appStore` / `collectionStore`) | Steam Web API keys (none needed) |
| Playtime, installed status, local review score &amp; store tags | Auth tokens, cookies, passwords, or account files |
| Your plugin filter settings in `millennium/config/config.json` | External servers, analytics, or telemetry (zero network calls) |

> [!NOTE]
> **Free-to-Play (F2P) games:** Because Steam Roulette never queries external APIs, it does not access purchase receipts. If you have F2P games in your library, toggle **Hide Free-to-Play (F2P)** inside the filter drawer (uses Steam's local Free to Play store tag).

---

## Installation

<div align="center">
  <img src="docs/assets/installer.png" alt="Steam Roulette Windows Installer" width="500" />
</div>

### Quick Install (Windows)

1. Download **`SteamRoulette-Setup.exe`** from the [**Latest Release**](https://github.com/rxen11/steam-roulette/releases/latest).
2. Review what will be installed and tick the consent checkbox.
3. Click **Install** — the plugin is automatically enabled for your next Steam launch.

> [!IMPORTANT]
> **Honest disclosure about Millennium:** Steam plugins require [Millennium](https://github.com/SteamClientHomebrew/Millennium) — a third-party open-source mod for the Steam desktop client (**not made by Valve**, MIT licensed). If you do not have Millennium yet, the installer downloads the latest stable release directly from official GitHub Releases only after your explicit consent. If Millennium is already installed, the installer **never updates or modifies it** and copies only `steam-roulette.star`.

<details>
<summary><b>What the installer does under the hood (full transparency)</b></summary>

- **Without your consent, it does nothing.**
- **If Millennium is not installed yet:**
  - Downloads only the latest **stable** release (`releases/latest`, never betas) strictly from official [`SteamClientHomebrew/Millennium`](https://github.com/SteamClientHomebrew/Millennium/releases). Does **not** bundle a copy of Millennium inside the `.exe`.
  - Verifies **SHA-256** against both GitHub Release API digest and the official `.sha256` file, enforces a **strict 5-file archive allowlist** (aborts without extracting on any unexpected or missing file), and checks Windows **Authenticode signatures** via `WinVerifyTrust`.
  - **Last verified Millennium version:** `v3.10.0`. If a newer stable release is published on GitHub, the installer warns you first and lets you choose whether to proceed.
  - Note: on Windows, Millennium updates itself automatically on the stable channel by default (configurable in Steam → **Millennium → Settings**).
- **If Millennium is already installed:** leaves Millennium, your themes, and other plugins completely untouched.
- **Steam process handling:** closes Steam only after asking for your explicit confirmation.
- **Permissions & antivirus:** runs with standard user rights (`asInvoker`) and asks for elevation only if your Steam folder denies write access. Never disables antivirus software or asks you to do so.

</details>

<details>
<summary><b>Manual install (if you already have Millennium v3+)</b></summary>

1. Download **`steam-roulette.star`** from the [Latest Release](https://github.com/rxen11/steam-roulette/releases/latest).
2. Copy it to `%STEAM%\millennium\plugins\steam-roulette.star` (typically `C:\Program Files (x86)\Steam\millennium\plugins\`).
3. Open Steam → **Steam → Millennium → Plugins**, enable **Steam Roulette**, and restart Steam.

</details>

<details>
<summary><b>About Windows SmartScreen</b></summary>

New open-source `.exe` builds without a paid code-signing certificate may trigger a Windows "Unknown publisher" SmartScreen prompt until signed via [SignPath Foundation](https://signpath.org/) or recognized by SmartScreen. Every release includes GitHub's built-in SHA-256 digests, Build Provenance Attestations, and the standalone `steam-roulette.star` file for manual installation without running the `.exe`.

</details>

### Uninstallation

Run **`SteamRoulette-Setup.exe`** again and click **Uninstall**:
- Always removes `steam-roulette.star` and its entry in `millennium/config/config.json` without touching other plugins or settings.
- Offers **Also uninstall Millennium** *only* if Millennium was installed by this setup and you explicitly check the box (and warns if other plugins or themes exist).

<details>
<summary><b>Building from source</b></summary>

Requires **Node.js 22+** and **Rust stable**.

```powershell
# 1. Build & test the plugin
cd plugin
npm ci
npm run typecheck
npm test
npm run build
# Output: plugin/dist/steam-roulette.star

# 2. Test & build the single-file Windows installer
cd ..\installer
cargo test
cargo build --release
# Output: installer/target/release/SteamRoulette-Setup.exe
```

</details>

---

## Русская версия

<p align="right"><a href="#steam-roulette">↑ English</a></p>

**Steam Roulette** — полностью локальный плагин-рулетка для библиотеки Steam на базе [Millennium](https://steambrew.app/) в стиле интерфейса Valve плюс однооконный установщик для Windows. Помогает наконец запустить купленные игры, которые пылятся в библиотеке без дела.

### Возможности

- **Нативный вид и интеграция со Steam** — кнопка 32×32 в шапке библиотеки ровно в размер соседней «Коллекции», пункт **Steam Roulette** в верхнем меню **Steam** и своя вкладка в **Steam → Настройки** (можно скрыть кнопку в библиотеке и запускать рулетку оттуда).
- **Плавная лента обложек (60/144 FPS)** — GPU-анимация реальных обложек 600×900, точная остановка стрелки, тихие отключаемые щелчки (Web Audio API), карточка выпавшей игры с кнопками **«Играть» / «Установить»**, переходом в **«Магазин»** и **«Ещё раз»**.
- **Умные фильтры (только игры)** — автоматически исключает DLC, программы, инструменты, саундтреки, демо, видео, сторонние ярлыки, скрытые и невышедшие игры:
  - Компактные выпадающие списки: **Ни разу** / **< 2 часов** / **Все игры** + фильтр отзывов Steam **Любые** / **Положит.+** / **Очень положит.+** (отсекает мусор с бесплатных раздач).
  - Выбор конкретной **коллекции Steam**, кнопка **⊘ Исключить из рулетки** (личный чёрный список со сбросом), тумблеры *Скрывать F2P*, *Семейный доступ* и *Скрытые игры*.
- **Счётчик и языки** — *«Из N игр ты не запустил M»*, русский и английский язык (подхватывается из Steam автоматически + кнопка `RU / EN`).

### Приватность и безопасность

Плагин работает **на 100% локально**:
- **Не требует ключей Steam Web API.**
- **Не читает** токены, куки, пароли и файлы авторизации Steam.
- **Ничего никуда не отправляет** — своих серверов и телеметрии нет.

### Установка и удаление (Windows)

1. Скачайте **`SteamRoulette-Setup.exe`** со страницы [**Последний релиз**](https://github.com/rxen11/steam-roulette/releases/latest).
2. Прочитайте описание и поставьте галочку согласия — **без вашего согласия установщик ничего не делает**.
3. Нажмите **«Установить»** — плагин скопируется и сам включится в `config.json`.

> [!IMPORTANT]
> **Честно про Millennium:** для работы плагинов в Steam нужен [Millennium](https://github.com/SteamClientHomebrew/Millennium) — сторонний открытый мод клиента (**не от Valve**, лицензия MIT).
> - Если Millennium ещё не стоит, установщик скачает последний **стабильный** релиз только с официального GitHub (копию внутри `.exe` не носит), проверит **SHA-256**, точный список из 5 файлов архива и цифровую подпись **Authenticode**. Проверенная версия: `v3.10.0` (если выйдет новее — предупредит, но не запретит установку).
> - Если Millennium **уже установлен**, установщик его **не обновляет и не трогает** — ставит только `steam-roulette.star`.
> - Steam закрывается только после вашего подтверждения. Права администратора запрашиваются только если папка Steam реально закрыта на запись. Антивирус не трогаем и отключать не советуем.

**Ручная установка (если Millennium v3+ уже стоит):** скачайте **`steam-roulette.star`** из [релиза](https://github.com/rxen11/steam-roulette/releases/latest), положите в `%STEAM%\millennium\plugins\` и включите в **Steam → Millennium → Plugins**.

**Удаление:** запустите **`SteamRoulette-Setup.exe`** повторно и нажмите **«Удалить»**. Плагин и его запись в `config.json` удалятся без ущерба для остальных плагинов; галочка **«Также удалить Millennium»** появляется только если Millennium ставил этот установщик и вы сами её отметили.

---

## License

MIT License — see [LICENSE](LICENSE).

<sub>Millennium is an independent open-source project by <a href="https://github.com/SteamClientHomebrew/Millennium">SteamClientHomebrew</a> (MIT). Steam and Valve are trademarks of Valve Corporation; Steam Roulette is not affiliated with Valve.</sub>
