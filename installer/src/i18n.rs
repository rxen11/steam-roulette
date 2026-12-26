use windows_sys::Win32::Globalization::GetUserDefaultUILanguage;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lang {
    Ru,
    En,
}

impl Lang {
    pub fn detect_system() -> Self {
        let lang_id = unsafe { GetUserDefaultUILanguage() };
        if (lang_id & 0x03FF) == 0x19 {
            Lang::Ru
        } else {
            Lang::En
        }
    }

    pub fn toggle(self) -> Self {
        match self {
            Lang::Ru => Lang::En,
            Lang::En => Lang::Ru,
        }
    }
}

pub struct Texts {
    pub window_title: &'static str,
    pub hero_ready_install: &'static str,
    pub hero_ready_uninstall: &'static str,
    pub hero_working: &'static str,
    pub hero_done_install: &'static str,
    pub hero_done_uninstall: &'static str,
    pub hero_subtitle: &'static str,
    pub section_steam: &'static str,
    pub browse_btn: &'static str,
    pub steam_not_found: &'static str,
    pub label_millennium: &'static str,
    pub label_plugin: &'static str,
    pub val_millennium_missing: &'static str,
    pub val_millennium_present: &'static str,
    pub val_plugin_missing: &'static str,
    pub val_plugin_present: &'static str,
    pub explain_fresh_install: &'static str,
    pub explain_plugin_only: &'static str,
    pub explain_installed: &'static str,
    pub consent_label: &'static str,
    pub uninstall_millennium_checkbox: &'static str,
    pub btn_install: &'static str,
    pub btn_uninstall: &'static str,
    pub btn_reinstall_plugin: &'static str,
    pub btn_launch_steam: &'static str,
    pub btn_close: &'static str,
    pub btn_working: &'static str,
    pub confirm_close_steam_title: &'static str,
    pub confirm_close_steam_body: &'static str,
    pub confirm_force_close_body: &'static str,
    pub confirm_newer_millennium_title: &'static str,
    pub confirm_other_addons_title: &'static str,
    pub confirm_other_addons_body: &'static str,
    pub elevation_title: &'static str,
    pub elevation_body: &'static str,
    pub err_title: &'static str,
    pub err_no_steam: &'static str,
    pub err_invalid_steam_folder: &'static str,
    pub step_checking_release: &'static str,
    pub step_downloading: &'static str,
    pub step_verifying_hash: &'static str,
    pub step_verifying_archive: &'static str,
    pub step_verifying_signature: &'static str,
    pub step_closing_steam: &'static str,
    pub step_installing_millennium: &'static str,
    pub step_installing_plugin: &'static str,
    pub step_removing_plugin: &'static str,
    pub step_removing_millennium: &'static str,
    pub done_install_msg: &'static str,
    pub done_uninstall_plugin_msg: &'static str,
    pub done_uninstall_all_msg: &'static str,
    pub cancelled_msg: &'static str,
    pub pick_steam_prompt: &'static str,
}

const RU: Texts = Texts {
    window_title: "Steam Roulette",
    hero_ready_install: "Готово к установке",
    hero_ready_uninstall: "Плагин установлен",
    hero_working: "Выполняется настройка...",
    hero_done_install: "Всё готово к запуску",
    hero_done_uninstall: "Удаление завершено",
    hero_subtitle: "Рулетка по несыгранным играм Steam (v1.0.0)",
    section_steam: "Папка Steam",
    browse_btn: "Выбрать...",
    steam_not_found: "Папка Steam не найдена — укажите вручную",
    label_millennium: "Millennium",
    label_plugin: "Steam Roulette",
    val_millennium_missing: "Не найден — скачается v3.10.0 с GitHub",
    val_millennium_present: "Уже установлен, не обновляем",
    val_plugin_missing: "Не установлен",
    val_plugin_present: "Установлен (v1.0.0)",
    explain_fresh_install: "Установится Millennium (сторонний открытый мод клиента Steam, не от Valve) и плагин Steam Roulette.\r\nАрхив качается только с официального GitHub с проверкой SHA-256, состава и подписи (проверено: v3.10.0). Без ключей API и отправки данных.",
    explain_plugin_only: "Millennium уже стоит — скопируется только плагин Steam Roulette и сразу включится в config.json.\r\nСуществующий Millennium, другие плагины и темы не будут изменены.",
    explain_installed: "Steam Roulette уже добавлен в вашу библиотеку Steam.\r\nУдаление уберёт файл плагина и его запись из config.json, не затрагивая остальные плагины и настройки.",
    consent_label: "Понимаю, что это сторонний мод (не от Valve), и согласен на установку",
    uninstall_millennium_checkbox: "Также удалить Millennium (был установлен этим установщиком)",
    btn_install: "Установить",
    btn_uninstall: "Удалить",
    btn_reinstall_plugin: "Переустановить",
    btn_launch_steam: "Запустить Steam",
    btn_close: "Закрыть",
    btn_working: "Подождите...",
    confirm_close_steam_title: "Закрыть Steam?",
    confirm_close_steam_body: "Steam сейчас запущен. Для безопасной установки или удаления нужно закрыть Steam.\n\nЗакрыть Steam сейчас?",
    confirm_force_close_body: "Steam не закрылся за несколько секунд. Завершить процессы Steam принудительно?",
    confirm_newer_millennium_title: "Новая версия Millennium",
    confirm_other_addons_title: "Найдены другие плагины или темы",
    confirm_other_addons_body: "В папке Millennium обнаружены другие плагины или темы, установленные помимо Steam Roulette.\n\nУдалить Millennium вместе с ними? (Нажмите «Нет», чтобы удалить только Steam Roulette.)",
    elevation_title: "Нужны права на запись в папку Steam",
    elevation_body: "У текущего пользователя нет прав на запись в выбранную папку Steam.\n\nПерезапустить установщик от имени администратора?",
    err_title: "Ошибка Steam Roulette",
    err_no_steam: "Не удалось найти папку Steam. Выберите папку, в которой находится steam.exe.",
    err_invalid_steam_folder: "В выбранной папке не найден файл steam.exe.",
    step_checking_release: "Проверяем последний стабильный релиз Millennium...",
    step_downloading: "Скачиваем официальный архив Millennium...",
    step_verifying_hash: "Проверяем SHA-256 (GitHub API + .sha256)...",
    step_verifying_archive: "Проверяем состав архива Millennium...",
    step_verifying_signature: "Проверяем цифровую подпись файлов Millennium...",
    step_closing_steam: "Закрываем Steam...",
    step_installing_millennium: "Распаковываем проверенный Millennium...",
    step_installing_plugin: "Копируем и включаем Steam Roulette...",
    step_removing_plugin: "Удаляем плагин Steam Roulette...",
    step_removing_millennium: "Удаляем файлы Millennium...",
    done_install_msg: "Установка завершена! Steam Roulette уже включён.\r\nЗапустите Steam и нажмите кнопку рулетки рядом с коллекциями в библиотеке.",
    done_uninstall_plugin_msg: "Плагин Steam Roulette удалён.\r\nMillennium и остальные настройки Steam не затронуты.",
    done_uninstall_all_msg: "Steam Roulette и Millennium полностью удалены.\r\nКлиент Steam возвращён в исходное состояние.",
    cancelled_msg: "Отменено. На диске ничего не изменено.",
    pick_steam_prompt: "Выберите папку установки Steam (где лежит steam.exe)",
};

const EN: Texts = Texts {
    window_title: "Steam Roulette",
    hero_ready_install: "Ready to install",
    hero_ready_uninstall: "Plugin installed",
    hero_working: "Setting things up...",
    hero_done_install: "Ready to roll",
    hero_done_uninstall: "Uninstall complete",
    hero_subtitle: "Unplayed Steam library roulette (v1.0.0)",
    section_steam: "Steam folder",
    browse_btn: "Browse...",
    steam_not_found: "Steam folder not found — choose manually",
    label_millennium: "Millennium",
    label_plugin: "Steam Roulette",
    val_millennium_missing: "Not found — will download v3.10.0 from GitHub",
    val_millennium_present: "Already installed, left untouched",
    val_plugin_missing: "Not installed",
    val_plugin_present: "Installed (v1.0.0)",
    explain_fresh_install: "This installs Millennium (a third-party open-source Steam mod, not by Valve) and the Steam Roulette plugin.\r\nDownloaded only from official GitHub Releases with SHA-256, manifest, and signature checks (verified: v3.10.0). No API keys or telemetry.",
    explain_plugin_only: "Millennium is already present — only Steam Roulette will be copied and enabled in config.json.\r\nYour existing Millennium, other plugins, and themes stay untouched.",
    explain_installed: "Steam Roulette is active in your Steam Library.\r\nUninstalling removes the plugin file and its config.json entry without touching other plugins or Steam settings.",
    consent_label: "I understand this is a third-party mod (not by Valve) and agree to install",
    uninstall_millennium_checkbox: "Also uninstall Millennium (installed by this setup)",
    btn_install: "Install",
    btn_uninstall: "Uninstall",
    btn_reinstall_plugin: "Reinstall",
    btn_launch_steam: "Launch Steam",
    btn_close: "Close",
    btn_working: "Please wait...",
    confirm_close_steam_title: "Close Steam?",
    confirm_close_steam_body: "Steam is currently running. Steam needs to be closed for safe installation or removal.\n\nClose Steam now?",
    confirm_force_close_body: "Steam did not exit within a few seconds. Force-close Steam processes?",
    confirm_newer_millennium_title: "Newer Millennium Version",
    confirm_other_addons_title: "Other Plugins or Themes Detected",
    confirm_other_addons_body: "Other Millennium plugins or themes were found besides Steam Roulette.\n\nUninstall Millennium and remove them too? (Click No to remove only Steam Roulette.)",
    elevation_title: "Write Access Required",
    elevation_body: "Your user account does not have write permission to this Steam folder.\n\nRestart setup as administrator?",
    err_title: "Steam Roulette Error",
    err_no_steam: "Could not locate Steam. Please select the folder containing steam.exe.",
    err_invalid_steam_folder: "The selected folder does not contain steam.exe.",
    step_checking_release: "Checking latest stable Millennium release...",
    step_downloading: "Downloading official Millennium archive...",
    step_verifying_hash: "Verifying SHA-256 (GitHub API + .sha256)...",
    step_verifying_archive: "Validating Millennium archive manifest...",
    step_verifying_signature: "Verifying Authenticode signatures...",
    step_closing_steam: "Closing Steam...",
    step_installing_millennium: "Extracting verified Millennium files...",
    step_installing_plugin: "Installing and enabling Steam Roulette...",
    step_removing_plugin: "Removing Steam Roulette plugin...",
    step_removing_millennium: "Removing Millennium files...",
    done_install_msg: "Setup complete! Steam Roulette is installed and enabled.\r\nLaunch Steam and click the roulette button next to Collections in your Library.",
    done_uninstall_plugin_msg: "Steam Roulette plugin has been removed.\r\nMillennium and all other Steam settings were left untouched.",
    done_uninstall_all_msg: "Steam Roulette and Millennium have been removed.\r\nYour Steam client is back to stock.",
    cancelled_msg: "Cancelled. No files were changed.",
    pick_steam_prompt: "Select your Steam installation folder (containing steam.exe)",
};

pub fn texts(lang: Lang) -> &'static Texts {
    match lang {
        Lang::Ru => &RU,
        Lang::En => &EN,
    }
}

pub fn format_newer_version_warning(lang: Lang, latest: &str, verified: &str) -> String {
    match lang {
        Lang::Ru => format!(
            "На GitHub вышла более новая стабильная версия Millennium ({latest}).\n\
             Последняя проверенная нами версия: v{verified}.\n\n\
             Установщик всё равно проверит SHA-256, состав архива и цифровую подпись.\n\
             Продолжить установку {latest}?"
        ),
        Lang::En => format!(
            "A newer stable version of Millennium ({latest}) is available on GitHub.\n\
             Last version verified by us: v{verified}.\n\n\
             Setup will still verify SHA-256, archive contents, and digital signatures.\n\
             Continue installing {latest}?"
        ),
    }
}
