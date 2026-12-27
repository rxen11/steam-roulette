<div align="center">

<img src="docs/assets/logo.png" width="76" height="76" alt="Steam Roulette" />

# Steam Roulette

A standalone roulette inside Steam for the games you bought and never played.

<p>
  <a href="https://github.com/rxen11/steam-roulette/releases/latest">
    <img src="https://img.shields.io/github/v/release/rxen11/steam-roulette?style=flat-square&color=e2a248&labelColor=181a1f" alt="Release" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-76c68c?style=flat-square&labelColor=181a1f" alt="MIT" />
  </a>
  <img src="https://img.shields.io/badge/Windows-10%20%2F%2011-0078d4?style=flat-square&labelColor=181a1f" alt="Windows" />
</p>

<p>
  <strong>English</strong> · <a href="#русский">Русский</a>
</p>

<br />

<img src="docs/assets/demo.gif" alt="Steam Roulette demo" width="700" />

</div>

## What it does

- Adds a roulette button to your Steam Library and opens anywhere in Steam with a customizable shortcut (default **`Ctrl+Alt+R`**; settings in the `Steam` menu and `Steam → Settings`).
- Filters **games only** — skips DLC, software, tools, soundtracks, demos, hidden and unreleased items.
- Modes: **Never played**, **< 2 hours**, **Long unplayed** (6 months / 1 year), **All**, plus a one-click **Installed** toggle and **multi-select Genre / Controller** filter.
- Switch between **1 game** and **3 games** (three synchronized vertical slot reels — pick your favorite).
- Filters out giveaway junk locally using Steam review scores (**Any**, **Positive+**, **Very Positive+**), Steam collections, an optional **Hide F2P** toggle, and a personal exclude button (`⊘`).
- Shows how many games you still haven't touched, keeps a **roll history** (up to 50 entries with a *Played after roll* badge), remembers the last rolled game across restarts, with optional click sounds and **EN / RU** UI.
- Lets you **Play / Install**, jump straight to the game in your **Library**, or open its **Store** page right from the result card.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/roulette-modal.png" alt="Roulette modal" /></td>
    <td width="50%"><img src="docs/assets/roulette-winner.png" alt="Winner card" /></td>
  </tr>
</table>

## Install (Windows)

1. Download **`SteamRoulette-Setup.exe`** from [Releases](https://github.com/rxen11/steam-roulette/releases/latest).
2. Run it, confirm, and click **Install**.

Setup works **100% offline** with zero external dependencies — it drops a single local loader (`bin\cef\cef.win64\userenv.dll`) into your Steam folder. To update or uninstall cleanly later, run the same `.exe`.

<p align="center">
  <img src="docs/assets/installer.png" alt="Setup window" width="460" />
</p>

> **Note:** Third-party Steam client mod (not by Valve). Built for Steam's Chromium `126` runtime with automatic ABI checks — if Valve upgrades Steam's Chromium version, the loader safely disables itself instead of crashing Steam until an update is released.

<details>
<summary>Manual install &amp; building from source</summary>

**Manual install:**  
Download `userenv.dll` from [Releases](https://github.com/rxen11/steam-roulette/releases/latest) and place it into `%STEAM%\bin\cef\cef.win64\` while Steam is closed. Remove the file to uninstall.

**Build from source (Node.js 22+ and Rust):**

```powershell
cd plugin && npm ci && npm run typecheck && npm test
cd ..\standalone && npm ci && npm run build
cd loader && cargo test && cargo build --release
cd ..\..\installer && cargo test && cargo build --release
```

</details>

## Privacy & Safety

- Runs 100% locally inside Steam (`appStore` / `collectionStore`).
- No Steam Web API key, no reading tokens/cookies/passwords, no network requests, no open ports, and no telemetry.
- **VAC:** runs only inside Steam's UI browser (`steamwebhelper.exe`) and never touches game processes.
- **Builds:** unsigned open-source binaries compiled publicly by GitHub Actions with [SLSA provenance attestations](https://github.com/rxen11/steam-roulette/attestations).

---

## Русский

<p align="right"><a href="#steam-roulette">↑ English</a></p>

Автономная рулетка прямо в библиотеке Steam для игр, которые ты купил и так ни разу не запустил.

### Что умеет

- Добавляет кнопку рулетки в библиотеку Steam и открывается из любого раздела по настраиваемой горячей клавише (по умолчанию **`Ctrl+Alt+R`**; настройки в меню `Steam` и в `Steam → Настройки`).
- Берёт **только игры** — без DLC, программ, инструментов, саундтреков, демо, скрытых и невышедших.
- Фильтры: **Ни разу**, **< 2 часов**, **Давно не играл** (6 месяцев / 1 год), **Все игры**, плюс быстрый тумблер **Установленные** и мультивыбор **Жанров / Геймпада**.
- Режим **1 игра / 3 игры** — три синхронных вертикальных барабана, можно выбрать одну из трёх игр.
- Отсекает мусор с раздач локально по отзывам Steam (**Любые**, **Положит.+**, **Очень положит.+**), по коллекциям Steam, тумблеру **Скрывать F2P** и кнопке исключения (`⊘`).
- Показывает, сколько игр ещё не запускались, ведёт **историю выпадений** (до 50 записей с пометкой *«Запускал после выпадения»*), запоминает последнюю выпавшую игру, есть отключаемые щелчки и переключение **RU / EN**.
- Из выпавшей карточки можно сразу нажать **Играть / Установить**, перейти в **Библиотеку** или открыть **Магазин**.

### Установка и удаление (Windows)

1. Скачай **`SteamRoulette-Setup.exe`** в [Releases](https://github.com/rxen11/steam-roulette/releases/latest).
2. Открой, поставь галочку и нажми **Установить**.

Установщик работает **полностью офлайн** и без сторонних зависимостей — кладёт ровно 1 локальный файл (`bin\cef\cef.win64\userenv.dll`). Для обновления или чистого удаления запусти этот же `.exe`.

> **Примечание:** сторонний мод клиента Steam (не от Valve). Собран под Chromium `126` в Steam со встроенной проверкой совместимости — если Valve обновят версию движка, мод просто тихо отключится, не роняя Steam, пока не выйдет обновление.

<details>
<summary>Ручная установка</summary>

Скачай `userenv.dll` из [Releases](https://github.com/rxen11/steam-roulette/releases/latest) и положи в `%STEAM%\bin\cef\cef.win64\` при закрытом Steam. Чтобы удалить — просто убери этот файл.

</details>

### Приватность и безопасность

- Работает полностью локально внутри клиента Steam.
- Без ключей Steam API, не читает токены/куки/пароли, без открытых портов, ничего никуда не отправляет.
- **VAC:** работает только в браузере интерфейса Steam (`steamwebhelper.exe`) и вообще не трогает процессы игр.
- **Сборка:** файлы без платной подписи, но собираются публично в GitHub Actions с [SLSA-аттестациями](https://github.com/rxen11/steam-roulette/attestations) — при желании можно собрать самому из исходников.

---

[MIT License](LICENSE) · Not affiliated with Valve.
