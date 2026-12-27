use crate::config::PLUGIN_VERSION;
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
    pub hero_ready_update: &'static str,
    pub hero_ready_uninstall: &'static str,
    pub hero_working: &'static str,
    pub hero_done_install: &'static str,
    pub hero_done_update: &'static str,
    pub hero_done_uninstall: &'static str,
    pub section_steam: &'static str,
    pub browse_btn: &'static str,
    pub steam_not_found: &'static str,
    pub label_plugin: &'static str,
    pub label_loader: &'static str,
    pub val_plugin_missing: &'static str,
    pub val_loader_missing: &'static str,
    pub val_loader_present: &'static str,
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
    pub step_updating_plugin: &'static str,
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
    hero_ready_update: "Доступно обновление",
    hero_ready_uninstall: "Steam Roulette установлен",
    hero_working: "Выполняется настройка...",
    hero_done_install: "Всё готово к запуску",
    hero_done_update: "Обновление установлено",
    hero_done_uninstall: "Удаление завершено",
    section_steam: "Папка Steam",
    browse_btn: "Выбрать...",
    steam_not_found: "Папка Steam не найдена — укажите вручную",
    label_plugin: "Steam Roulette",
    label_loader: "Загрузчик",
    val_plugin_missing: "Не установлен",
    val_loader_missing: "Millennium (скачается с GitHub)",
    val_loader_present: "Готов (уже установлен)",
    explain_fresh_install: "Установится Steam Roulette и открытый загрузчик Millennium (сторонний мод клиента Steam, не от Valve).\r\nАрхив качается с официального GitHub с проверкой SHA-256, состава и подписи (проверено: v3.10.0). Без ключей API и отправки данных.",
    explain_plugin_only: "Загрузчик уже установлен — добавится только Steam Roulette и сразу включится.\r\nОстальные дополнения и настройки Steam не будут изменены.",
    explain_installed: "Steam Roulette уже добавлен в вашу библиотеку Steam.\r\nУдаление уберёт только Steam Roulette, не затрагивая остальные дополнения и настройки.",
    consent_label: "Понимаю, что это сторонний мод (не от Valve), и согласен на установку",
    uninstall_millennium_checkbox: "Также удалить загрузчик Millennium (установлен этим установщиком)",
    btn_install: "Установить",
    btn_uninstall: "Удалить",
    btn_reinstall_plugin: "Переустановить",
    btn_launch_steam: "Запустить Steam",
    btn_close: "Закрыть",
    btn_working: "Подождите...",
    confirm_close_steam_title: "Закрыть Steam?",
    confirm_close_steam_body: "Steam сейчас запущен. Для безопасной установки или удаления нужно закрыть Steam.\n\nЗакрыть Steam сейчас?",
    confirm_force_close_body: "Steam не закрылся за несколько секунд. Завершить процессы Steam принудительно?",
    confirm_newer_millennium_title: "Новая версия загрузчика",
    confirm_other_addons_title: "Найдены другие дополнения",
    confirm_other_addons_body: "Обнаружены другие плагины или темы Steam помимо Steam Roulette.\n\nУдалить загрузчик Millennium вместе с ними? (Нажмите «Нет», чтобы убрать только Steam Roulette.)",
    elevation_title: "Нужны права на запись в папку Steam",
    elevation_body: "У текущего пользователя нет прав на запись в выбранную папку Steam.\n\nПерезапустить установщик от имени администратора?",
    err_title: "Ошибка Steam Roulette",
    err_no_steam: "Не удалось найти папку Steam. Выберите папку, в которой находится steam.exe.",
    err_invalid_steam_folder: "В выбранной папке не найден файл steam.exe.",
    step_checking_release: "Проверяем последний стабильный релиз загрузчика...",
    step_downloading: "Скачиваем официальный архив загрузчика...",
    step_verifying_hash: "Проверяем SHA-256 (GitHub API + .sha256)...",
    step_verifying_archive: "Проверяем состав архива...",
    step_verifying_signature: "Проверяем цифровую подпись файлов...",
    step_closing_steam: "Закрываем Steam...",
    step_installing_millennium: "Распаковываем проверенные файлы...",
    step_installing_plugin: "Устанавливаем Steam Roulette...",
    step_updating_plugin: "Обновляем Steam Roulette...",
    step_removing_plugin: "Удаляем Steam Roulette...",
    step_removing_millennium: "Удаляем файлы загрузчика...",
    done_install_msg: "Установка завершена! Steam Roulette готов к работе.\r\nЗапустите Steam и нажмите иконку рулетки в библиотеке или Ctrl+Alt+R.",
    done_uninstall_plugin_msg: "Steam Roulette удалён.\r\nОстальные настройки и дополнения Steam не затронуты.",
    done_uninstall_all_msg: "Steam Roulette и загрузчик полностью удалены.\r\nКлиент Steam возвращён в исходное состояние.",
    cancelled_msg: "Отменено. На диске ничего не изменено.",
    pick_steam_prompt: "Выберите папку установки Steam (где лежит steam.exe)",
};

const EN: Texts = Texts {
    window_title: "Steam Roulette",
    hero_ready_install: "Ready to install",
    hero_ready_update: "Update available",
    hero_ready_uninstall: "Steam Roulette installed",
    hero_working: "Setting things up...",
    hero_done_install: "Ready to roll",
    hero_done_update: "Update installed",
    hero_done_uninstall: "Uninstall complete",
    section_steam: "Steam folder",
    browse_btn: "Browse...",
    steam_not_found: "Steam folder not found — choose manually",
    label_plugin: "Steam Roulette",
    label_loader: "Loader",
    val_plugin_missing: "Not installed",
    val_loader_missing: "Millennium (will download from GitHub)",
    val_loader_present: "Ready (already installed)",
    explain_fresh_install: "Installs Steam Roulette and the open-source Millennium loader (third-party Steam mod, not by Valve).\r\nDownloaded from official GitHub with SHA-256, manifest, and signature checks (verified: v3.10.0). No API keys or telemetry.",
    explain_plugin_only: "Loader is already present — only Steam Roulette will be added and enabled automatically.\r\nYour existing mods, themes, and Steam settings stay untouched.",
    explain_installed: "Steam Roulette is active in your Steam Library.\r\nUninstalling removes only Steam Roulette without touching your other add-ons or Steam settings.",
    consent_label: "I understand this is a third-party mod (not by Valve) and agree to install",
    uninstall_millennium_checkbox: "Also remove the Millennium loader (installed by this setup)",
    btn_install: "Install",
    btn_uninstall: "Uninstall",
    btn_reinstall_plugin: "Reinstall",
    btn_launch_steam: "Launch Steam",
    btn_close: "Close",
    btn_working: "Please wait...",
    confirm_close_steam_title: "Close Steam?",
    confirm_close_steam_body: "Steam is currently running. Steam needs to be closed for safe installation or removal.\n\nClose Steam now?",
    confirm_force_close_body: "Steam did not exit within a few seconds. Force-close Steam processes?",
    confirm_newer_millennium_title: "Newer Loader Version",
    confirm_other_addons_title: "Other Add-ons Detected",
    confirm_other_addons_body: "Other Steam plugins or themes were found besides Steam Roulette.\n\nRemove the Millennium loader and those add-ons too? (Click No to remove only Steam Roulette.)",
    elevation_title: "Write Access Required",
    elevation_body: "Your user account does not have write permission to this Steam folder.\n\nRestart setup as administrator?",
    err_title: "Steam Roulette Error",
    err_no_steam: "Could not locate Steam. Please select the folder containing steam.exe.",
    err_invalid_steam_folder: "The selected folder does not contain steam.exe.",
    step_checking_release: "Checking latest stable loader release...",
    step_downloading: "Downloading official loader archive...",
    step_verifying_hash: "Verifying SHA-256 (GitHub API + .sha256)...",
    step_verifying_archive: "Validating archive contents...",
    step_verifying_signature: "Verifying Authenticode signatures...",
    step_closing_steam: "Closing Steam...",
    step_installing_millennium: "Extracting verified loader files...",
    step_installing_plugin: "Installing Steam Roulette...",
    step_updating_plugin: "Updating Steam Roulette...",
    step_removing_plugin: "Removing Steam Roulette...",
    step_removing_millennium: "Removing loader files...",
    done_install_msg: "Setup complete! Steam Roulette is ready.\r\nLaunch Steam and click the roulette icon in your Library or press Ctrl+Alt+R.",
    done_uninstall_plugin_msg: "Steam Roulette has been removed.\r\nAll other Steam settings and add-ons were left untouched.",
    done_uninstall_all_msg: "Steam Roulette and the loader have been removed.\r\nYour Steam client is back to stock.",
    cancelled_msg: "Cancelled. No files were changed.",
    pick_steam_prompt: "Select your Steam installation folder (containing steam.exe)",
};

pub fn texts(lang: Lang) -> &'static Texts {
    match lang {
        Lang::Ru => &RU,
        Lang::En => &EN,
    }
}

pub fn format_hero_subtitle(lang: Lang) -> String {
    match lang {
        Lang::Ru => format!("Рулетка по несыгранным играм Steam (v{PLUGIN_VERSION})"),
        Lang::En => format!("Unplayed Steam library roulette (v{PLUGIN_VERSION})"),
    }
}

pub fn format_plugin_present(lang: Lang, installed_ver: Option<&str>) -> String {
    match (lang, installed_ver) {
        (Lang::Ru, Some(v)) => format!("Установлен (v{v})"),
        (Lang::Ru, None) => "Установлен".to_string(),
        (Lang::En, Some(v)) => format!("Installed (v{v})"),
        (Lang::En, None) => "Installed".to_string(),
    }
}

pub fn format_plugin_update_row(installed_ver: &str) -> String {
    format!("v{installed_ver} → v{PLUGIN_VERSION}")
}

pub fn format_btn_update(lang: Lang) -> String {
    match lang {
        Lang::Ru => format!("Обновить до v{PLUGIN_VERSION}"),
        Lang::En => format!("Update to v{PLUGIN_VERSION}"),
    }
}

pub fn format_explain_update(lang: Lang, installed_ver: &str) -> String {
    match lang {
        Lang::Ru => format!(
            "Найдена новая версия Steam Roulette (v{installed_ver} → v{PLUGIN_VERSION}).\r\nОбновится только плагин — фильтры, чёрный список, загрузчик и настройки Steam сохранятся."
        ),
        Lang::En => format!(
            "A newer version of Steam Roulette is available (v{installed_ver} → v{PLUGIN_VERSION}).\r\nOnly the plugin file is updated — your filters, blacklist, loader, and Steam settings stay untouched."
        ),
    }
}

pub fn format_done_update_msg(lang: Lang) -> String {
    match lang {
        Lang::Ru => format!(
            "Обновлено до v{PLUGIN_VERSION}! Steam Roulette готов к работе.\r\nЗапустите Steam и нажмите иконку рулетки в библиотеке или Ctrl+Alt+R."
        ),
        Lang::En => format!(
            "Updated to v{PLUGIN_VERSION}! Steam Roulette is ready.\r\nLaunch Steam and click the roulette icon in your Library or press Ctrl+Alt+R."
        ),
    }
}

pub fn format_newer_version_warning(lang: Lang, latest: &str, verified: &str) -> String {
    match lang {
        Lang::Ru => format!(
            "На GitHub вышла более новая стабильная версия Millennium ({latest}).\n\
             Последняя проверенная версия: v{verified}.\n\n\
             Установщик всё равно проверит SHA-256, состав архива и цифровую подпись.\n\
             Продолжить установку {latest}?"
        ),
        Lang::En => format!(
            "A newer stable version of Millennium ({latest}) is available on GitHub.\n\
             Last verified version: v{verified}.\n\n\
             Setup will still verify SHA-256, archive contents, and digital signatures.\n\
             Continue installing {latest}?"
        ),
    }
}
