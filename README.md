<div align="center">

<img src="docs/assets/logo.png" width="76" height="76" alt="Steam Roulette" />

# Steam Roulette

A roulette inside Steam for the games you bought and never played.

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

- Adds a roulette button to your Steam Library (plus a settings item in the `Steam` menu and `Steam → Settings`, where you can hide the button if you want).
- Filters **games only** — skips DLC, software, tools, soundtracks, demos, hidden and unreleased items.
- Modes: **Never played**, **< 2 hours**, **All**.
- Filters out giveaway junk locally using Steam review scores (**Any**, **Positive+**, **Very Positive+**), Steam collections, an optional **Hide F2P** toggle, and a personal exclude button (`⊘`).
- Shows how many games you still haven't touched, with optional click sounds and **EN / RU** UI.
- Lets you **Play / Install** or open the **Store** page right from the result card.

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

To uninstall, run the same `.exe` and click **Uninstall**.

<p align="center">
  <img src="docs/assets/installer.png" alt="Setup window" width="460" />
</p>

> **Note:** Uses the open-source [Millennium](https://github.com/SteamClientHomebrew/Millennium) loader (third-party Steam mod, not by Valve). Setup downloads the latest stable release from official GitHub with SHA-256 and signature checks (tested on `v3.10.0`), or leaves your existing install untouched.

<details>
<summary>Manual install &amp; building from source</summary>

**Manual install (if you already have Millennium v3+):**  
Download `steam-roulette.star` from [Releases](https://github.com/rxen11/steam-roulette/releases/latest), drop it into `%STEAM%\millennium\plugins\`, and enable it in **Steam → Millennium → Plugins**.

**Build from source (Node.js 22+ and Rust):**

```powershell
cd plugin && npm ci && npm test && npm run build
cd ..\installer && cargo test && cargo build --release
```

</details>

## Privacy

- Runs 100% locally inside Steam (`appStore` / `collectionStore`).
- No Steam Web API key, no reading tokens/cookies/passwords, no network requests or telemetry.

---

## Русский

<p align="right"><a href="#steam-roulette">↑ English</a></p>

Рулетка прямо в библиотеке Steam для игр, которые ты купил и так ни разу не запустил.

### Что умеет

- Добавляет кнопку рулетки в библиотеку Steam (и настройки в меню `Steam` и `Steam → Настройки` — там кнопку можно скрыть).
- Берёт **только игры** — без DLC, программ, инструментов, саундтреков, демо, скрытых и невышедших.
- Фильтры: **Ни разу**, **< 2 часов**, **Все игры**.
- Отсекает мусор с раздач локально по отзывам Steam (**Любые**, **Положит.+**, **Очень положит.+**), по коллекциям Steam, тумблеру **Скрывать F2P** и кнопке исключения (`⊘`).
- Показывает, сколько игр ещё не запускались, есть отключаемые щелчки и переключение **RU / EN**.
- Из выпавшей карточки можно сразу нажать **Играть / Установить** или открыть **Магазин**.

### Установка и удаление (Windows)

1. Скачай **`SteamRoulette-Setup.exe`** в [Releases](https://github.com/rxen11/steam-roulette/releases/latest).
2. Открой, поставь галочку и нажми **Установить**.

Для удаления запусти этот же `.exe` и нажми **Удалить**.

> **Примечание:** под капотом используется открытый загрузчик [Millennium](https://github.com/SteamClientHomebrew/Millennium) (сторонний мод Steam, не от Valve). Если его нет, установщик скачает последний стабильный релиз с официального GitHub с проверкой SHA-256 и подписи (проверено на `v3.10.0`); если уже стоит — не тронет. При удалении загрузчик убирается только по твоей галочке.

<details>
<summary>Ручная установка</summary>

Если загрузчик уже установлен, можно просто скачать `steam-roulette.star` из [Releases](https://github.com/rxen11/steam-roulette/releases/latest) и положить в `%STEAM%\millennium\plugins\`.

</details>

### Приватность

- Работает полностью локально внутри клиента Steam.
- Без ключей Steam API, не читает токены/куки/пароли, ничего никуда не отправляет.

---

[MIT License](LICENSE) · Not affiliated with Valve.
