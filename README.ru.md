<div align="center">

<img src="docs/assets/logo.png" width="76" height="76" alt="Steam Roulette" />

# Steam Roulette

Рулетка прямо в библиотеке Steam для игр, которые ты купил и так ни разу не запустил.

<p>
  <a href="README.md">English</a> · <strong>Русский</strong> · <a href="https://github.com/rxen11/steam-roulette/releases/latest">Скачать</a>
</p>

<img src="docs/assets/demo.gif" alt="Steam Roulette demo" width="700" />

</div>

## Что умеет

- Добавляет кнопку рулетки в библиотеку Steam и открывается из любого раздела по **`Ctrl+Alt+R`** (настройки есть в меню `Steam` и в `Steam → Настройки` — там можно скрыть кнопку или отключить клавишу).
- Берёт **только игры** — без DLC, программ, инструментов, саундтреков, демо, скрытых и невышедших.
- Фильтры: **Ни разу**, **< 2 часов**, **Все игры**, плюс быстрый тумблер **Установленные** и выбор **Жанра / Геймпада**.
- Отсекает мусор с раздач локально по отзывам Steam (**Любые**, **Положит.+**, **Очень положит.+**), по коллекциям Steam, тумблеру **Скрывать F2P** и кнопке исключения (`⊘`).
- Показывает, сколько игр ещё не запускались, есть отключаемые щелчки и переключение **RU / EN**.
- Из выпавшей карточки можно сразу нажать **Играть / Установить**, перейти в **Библиотеку** или открыть **Магазин**.

## Скриншоты

<table>
  <tr>
    <td width="50%"><img src="docs/assets/roulette-modal.png" alt="Окно рулетки" /></td>
    <td width="50%"><img src="docs/assets/roulette-winner.png" alt="Карточка игры" /></td>
  </tr>
</table>

## Установка и удаление (Windows)

1. Скачай **`SteamRoulette-Setup.exe`** в [Releases](https://github.com/rxen11/steam-roulette/releases/latest).
2. Открой, поставь галочку и нажми **Установить**.

Для обновления или удаления запусти этот же `.exe` — он сам определит установленную версию.

<p align="center">
  <img src="docs/assets/installer.png" alt="Установщик" width="460" />
</p>

> **Примечание:** под капотом используется открытый загрузчик [Millennium](https://github.com/SteamClientHomebrew/Millennium) (сторонний мод Steam, не от Valve). Если его нет, установщик скачает последний стабильный релиз с официального GitHub с проверкой SHA-256 и подписи (проверено на `v3.10.0`); если уже стоит — не тронет. При удалении загрузчик убирается только по твоей галочке.

<details>
<summary>Ручная установка</summary>

Если загрузчик уже установлен, можно просто скачать `steam-roulette.star` из [Releases](https://github.com/rxen11/steam-roulette/releases/latest) и положить в `%STEAM%\millennium\plugins\`.

</details>

## Приватность

- Работает полностью локально внутри клиента Steam.
- Без ключей Steam API, не читает токены/куки/пароли, ничего никуда не отправляет.

---

[MIT License](LICENSE) · Не связано с Valve.
