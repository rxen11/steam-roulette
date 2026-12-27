<div align="center">

<img src="docs/assets/logo.png" width="76" height="76" alt="Steam Roulette" />

# Steam Roulette

A standalone roulette inside Steam for the games you bought and never played.

<p>
  <a href="https://github.com/rxen11/steam-roulette/releases/latest">
    <img src="docs/assets/badge-release.svg" alt="Release" height="24" />
  </a>
  &nbsp;
  <a href="LICENSE">
    <img src="docs/assets/badge-license.svg" alt="MIT" height="24" />
  </a>
  &nbsp;
  <img src="docs/assets/badge-windows.svg" alt="Windows 10 / 11" height="24" />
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
- Optional **update notice** inside Steam when a newer stable release is published on GitHub (with *Update* and *Later* buttons).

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

- Runs locally inside Steam (`appStore` / `collectionStore`).
- No Steam Web API key, no reading tokens/cookies/passwords, no open ports, and no telemetry.
- Makes at most one anonymous read-only check per Steam launch to `api.github.com` to see if a newer release exists (sends no user data and can be disabled in Settings).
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
- Уведомление о **новой версии** прямо в Steam (кнопки *«Обновить»* и *«Попозже»*, отключается в настройках).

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

- Работает локально внутри клиента Steam.
- Без ключей Steam API, не читает токены/куки/пароли, без открытых портов и телеметрии.
- Делает максимум один анонимный запрос к `api.github.com` при запуске Steam, чтобы проверить наличие новой версии (никакие данные пользователя не отправляются, отключается в настройках).
- **VAC:** работает только в браузере интерфейса Steam (`steamwebhelper.exe`) и вообще не трогает процессы игр.
- **Сборка:** файлы без платной подписи, но собираются публично в GitHub Actions с [SLSA-аттестациями](https://github.com/rxen11/steam-roulette/attestations) — при желании можно собрать самому из исходников.

---

[MIT License](LICENSE) · Not affiliated with Valve.
