use crate::standalone::STANDALONE_VERSION;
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
    pub hero_done_uninstall: &'static str,
    pub section_steam: &'static str,
    pub browse_btn: &'static str,
    pub steam_not_found: &'static str,
    pub label_status: &'static str,
    pub label_mode: &'static str,
    pub val_not_installed: &'static str,
    pub val_mode_ready: &'static str,
    pub val_mode_foreign_dll: &'static str,
    pub explain_install: &'static str,
    pub explain_update: &'static str,
    pub explain_installed: &'static str,
    pub consent_label: &'static str,
    pub btn_install: &'static str,
    pub btn_update: &'static str,
    pub btn_uninstall: &'static str,
    pub btn_reinstall: &'static str,
    pub btn_launch_steam: &'static str,
    pub btn_close: &'static str,
    pub btn_working: &'static str,
    pub confirm_close_steam_title: &'static str,
    pub confirm_close_steam_body: &'static str,
    pub confirm_force_close_body: &'static str,
    pub elevation_title: &'static str,
    pub elevation_body: &'static str,
    pub err_title: &'static str,
    pub err_no_steam: &'static str,
    pub err_invalid_steam_folder: &'static str,
    pub step_closing_steam: &'static str,
    pub step_installing: &'static str,
    pub step_removing: &'static str,
    pub done_install_msg: &'static str,
    pub done_uninstall_msg: &'static str,
    pub cancelled_msg: &'static str,
    pub pick_steam_prompt: &'static str,
}

const RU: Texts = Texts {
    window_title: "Steam Roulette",
    hero_ready_install: "Установка Steam Roulette",
    hero_ready_update: "Обновление Steam Roulette",
    hero_ready_uninstall: "Steam Roulette установлен",
    hero_working: "Выполняется настройка...",
    hero_done_install: "Готово к запуску",
    hero_done_uninstall: "Удаление завершено",
    section_steam: "Папка Steam",
    browse_btn: "Выбрать...",
    steam_not_found: "Папка Steam не найдена — укажите вручную",
    label_status: "Steam Roulette",
    label_mode: "Режим работы",
    val_not_installed: "Не установлен",
    val_mode_ready: "Автономно (1 локальный файл, офлайн)",
    val_mode_foreign_dll: "Конфликт: найден чужой userenv.dll",
    explain_install: "Ставит 1 локальный файл (bin\\cef\\cef.win64\\userenv.dll) полностью офлайн — ничего не скачивает из сети.\r\nСторонний мод клиента Steam (не от Valve). Без ключей API, куки и телеметрии.",
    explain_update: "Найдена более ранняя версия Steam Roulette. Обновление заменит только файл загрузчика (bin\\cef\\cef.win64\\userenv.dll), сохранив все настройки.",
    explain_installed: "Steam Roulette установлен в вашей библиотеке Steam (bin\\cef\\cef.win64\\userenv.dll).\r\nУдаление полностью уберёт этот файл и вернёт клиент Steam в исходное состояние.",
    consent_label: "Понимаю, что это сторонний мод клиента Steam (не от Valve), и согласен",
    btn_install: "Установить",
    btn_update: "Обновить",
    btn_uninstall: "Удалить",
    btn_reinstall: "Переустановить",
    btn_launch_steam: "Запустить Steam",
    btn_close: "Закрыть",
    btn_working: "Подождите...",
    confirm_close_steam_title: "Закрыть Steam?",
    confirm_close_steam_body: "Steam сейчас запущен. Для безопасной установки или удаления нужно закрыть Steam.\n\nЗакрыть Steam сейчас?",
    confirm_force_close_body: "Steam не закрылся за несколько секунд. Завершить процессы Steam принудительно?",
    elevation_title: "Нужны права на запись в папку Steam",
    elevation_body: "У текущего пользователя нет прав на запись в выбранную папку Steam.\n\nПерезапустить установщик от имени администратора?",
    err_title: "Ошибка Steam Roulette",
    err_no_steam: "Не удалось найти папку Steam. Выберите папку, в которой находится steam.exe.",
    err_invalid_steam_folder: "В выбранной папке не найден файл steam.exe.",
    step_closing_steam: "Закрываем Steam...",
    step_installing: "Устанавливаем Steam Roulette...",
    step_removing: "Удаляем Steam Roulette...",
    done_install_msg: "Готово! Steam Roulette установлен.\r\nЗапустите Steam и нажмите иконку рулетки в библиотеке или Ctrl+Alt+R.",
    done_uninstall_msg: "Steam Roulette полностью удалён.\r\nКлиент Steam возвращён в исходное состояние.",
    cancelled_msg: "Отменено. На диске ничего не изменено.",
    pick_steam_prompt: "Выберите папку установки Steam (где лежит steam.exe)",
};

const EN: Texts = Texts {
    window_title: "Steam Roulette",
    hero_ready_install: "Install Steam Roulette",
    hero_ready_update: "Update Steam Roulette",
    hero_ready_uninstall: "Steam Roulette installed",
    hero_working: "Setting things up...",
    hero_done_install: "Ready to roll",
    hero_done_uninstall: "Uninstall complete",
    section_steam: "Steam folder",
    browse_btn: "Browse...",
    steam_not_found: "Steam folder not found — choose manually",
    label_status: "Steam Roulette",
    label_mode: "Mode",
    val_not_installed: "Not installed",
    val_mode_ready: "Standalone (1 local file, offline)",
    val_mode_foreign_dll: "Conflict: foreign userenv.dll found",
    explain_install: "Installs 1 local file (bin\\cef\\cef.win64\\userenv.dll) completely offline — zero network downloads.\r\nThird-party Steam client mod (not by Valve). No API keys, cookies, or telemetry.",
    explain_update: "An earlier version of Steam Roulette is installed. Updating replaces only the loader file (bin\\cef\\cef.win64\\userenv.dll) and keeps your settings.",
    explain_installed: "Steam Roulette is installed in your Steam Library (bin\\cef\\cef.win64\\userenv.dll).\r\nUninstalling removes only this file and restores your Steam client to stock.",
    consent_label: "I understand this is a third-party Steam client mod (not by Valve) and agree",
    btn_install: "Install",
    btn_update: "Update",
    btn_uninstall: "Uninstall",
    btn_reinstall: "Reinstall",
    btn_launch_steam: "Launch Steam",
    btn_close: "Close",
    btn_working: "Please wait...",
    confirm_close_steam_title: "Close Steam?",
    confirm_close_steam_body: "Steam is currently running. Steam needs to be closed for safe installation or removal.\n\nClose Steam now?",
    confirm_force_close_body: "Steam did not exit within a few seconds. Force-close Steam processes?",
    elevation_title: "Write Access Required",
    elevation_body: "Your user account does not have write permission to this Steam folder.\n\nRestart setup as administrator?",
    err_title: "Steam Roulette Error",
    err_no_steam: "Could not locate Steam. Please select the folder containing steam.exe.",
    err_invalid_steam_folder: "The selected folder does not contain steam.exe.",
    step_closing_steam: "Closing Steam...",
    step_installing: "Installing Steam Roulette...",
    step_removing: "Removing Steam Roulette...",
    done_install_msg: "Setup complete! Steam Roulette is ready.\r\nLaunch Steam and click the roulette icon in your Library or press Ctrl+Alt+R.",
    done_uninstall_msg: "Steam Roulette has been removed.\r\nYour Steam client is back to stock.",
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
        Lang::Ru => format!("Автономный мод Steam · v{STANDALONE_VERSION}"),
        Lang::En => format!("Standalone Steam Mod · v{STANDALONE_VERSION}"),
    }
}

pub fn format_installed_badge(lang: Lang, installed_ver: &str) -> String {
    if installed_ver != STANDALONE_VERSION {
        match lang {
            Lang::Ru => format!("Доступно обновление (v{installed_ver} → v{STANDALONE_VERSION})"),
            Lang::En => format!("Update available (v{installed_ver} → v{STANDALONE_VERSION})"),
        }
    } else {
        match lang {
            Lang::Ru => format!("Установлен (v{STANDALONE_VERSION})"),
            Lang::En => format!("Installed (v{STANDALONE_VERSION})"),
        }
    }
}
