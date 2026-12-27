#![cfg_attr(not(test), windows_subsystem = "windows")]

mod config;
mod http;
mod i18n;
mod millennium;
mod steam;

use config::{
    clear_install_state, disable_plugin_in_config, enable_plugin_in_config,
    has_other_millennium_addons, load_install_state, save_install_state, InstallState, PLUGIN_ID,
    PLUGIN_VERSION,
};
use i18n::{
    format_btn_update, format_done_update_msg, format_explain_update, format_hero_subtitle,
    format_newer_version_warning, format_plugin_present, format_plugin_update_row, texts, Lang,
};
use millennium::{
    compute_sha256_hex, constant_time_eq_hex, detect_installed_plugin_version, detect_millennium,
    detect_steam_roulette, extract_and_verify_millennium, install_plugin_star,
    is_newer_than_verified, is_plugin_update_available, parse_latest_release, parse_sha256_file,
    uninstall_millennium_files, uninstall_plugin_star, LAST_VERIFIED_VERSION,
    MILLENNIUM_RELEASES_LATEST_API,
};
use std::path::PathBuf;
use std::ptr;
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use steam::{
    detect_steam_path, force_close_steam, graceful_shutdown_steam, is_steam_running,
    is_valid_steam_dir, launch_steam, pick_folder_dialog, probe_write_access, relaunch_elevated,
    to_wide,
};
use windows_sys::Win32::Foundation::{COLORREF, HINSTANCE, HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute;
use windows_sys::Win32::Graphics::Gdi::{
    BeginPaint, BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, CreateFontW, CreatePen,
    CreateSolidBrush, DeleteDC, DeleteObject, DrawTextW, EndPaint, FillRect, InvalidateRect,
    LineTo, MoveToEx, RoundRect, SelectObject, SetBkMode, SetTextColor, CLEARTYPE_QUALITY,
    CLIP_DEFAULT_PRECIS, COLOR_WINDOW, DEFAULT_CHARSET, DEFAULT_PITCH, DT_CENTER, DT_END_ELLIPSIS,
    DT_LEFT, DT_SINGLELINE, DT_VCENTER, DT_WORDBREAK, FW_NORMAL, FW_SEMIBOLD, HBRUSH, HDC, HFONT,
    OUT_TT_PRECIS, PAINTSTRUCT, PS_SOLID, SRCCOPY, TRANSPARENT,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Controls::{
    InitCommonControlsEx, DRAWITEMSTRUCT, ICC_STANDARD_CLASSES, INITCOMMONCONTROLSEX,
    ODS_DISABLED, ODS_SELECTED, WM_MOUSELEAVE,
};
use windows_sys::Win32::UI::HiDpi::{
    AdjustWindowRectExForDpi, GetDpiForWindow, SetProcessDpiAwarenessContext,
    DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2,
};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    EnableWindow, IsWindowEnabled, TrackMouseEvent, TME_LEAVE, TRACKMOUSEEVENT,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CallWindowProcW, CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, DrawIconEx,
    GetClientRect, GetMessageW, GetSystemMetrics, GetWindowLongPtrW, GetWindowTextW, LoadCursorW,
    LoadImageW, MessageBoxW, PostMessageW, PostQuitMessage, RegisterClassExW, SetCursor,
    SetWindowLongPtrW, SetWindowPos, SetWindowTextW, ShowWindow, TranslateMessage, BS_OWNERDRAW,
    CS_HREDRAW, CS_VREDRAW, DI_NORMAL, GWLP_USERDATA, GWLP_WNDPROC, HICON, IDC_ARROW, IDC_HAND,
    IDYES, IMAGE_ICON, LR_DEFAULTSIZE, MB_ICONERROR, MB_ICONQUESTION, MB_ICONWARNING, MB_OK,
    MB_YESNO, MSG, SM_CXSCREEN, SM_CYSCREEN, SWP_NOZORDER, SW_HIDE, SW_SHOW, WM_APP, WM_COMMAND,
    WM_DESTROY, WM_DRAWITEM, WM_ERASEBKGND, WM_MOUSEMOVE, WM_PAINT, WM_SETCURSOR, WNDCLASSEXW,
    WNDPROC, WS_CAPTION, WS_CHILD, WS_CLIPCHILDREN, WS_MINIMIZEBOX, WS_SYSMENU, WS_TABSTOP,
    WS_VISIBLE,
};

const EMBEDDED_PLUGIN_STAR: &[u8] = include_bytes!("../../plugin/dist/steam-roulette.star");

// Control IDs
const ID_BTN_LANG: isize = 101;
const ID_BTN_BROWSE: isize = 102;
const ID_CHK_OPTION: isize = 103;
const ID_BTN_PRIMARY: isize = 104;
const ID_BTN_SECONDARY: isize = 105;

// Custom worker -> UI messages
const WM_APP_PROGRESS: u32 = WM_APP + 1;
const WM_APP_DONE: u32 = WM_APP + 2;

static ORIG_BTN_PROC: AtomicIsize = AtomicIsize::new(0);
static HOVERED_CTRL: AtomicIsize = AtomicIsize::new(0);

// "Midnight Brass & Charcoal" custom identity palette
const fn rgb(r: u8, g: u8, b: u8) -> COLORREF {
    (r as u32) | ((g as u32) << 8) | ((b as u32) << 16)
}

const COL_CANVAS: COLORREF = rgb(18, 19, 22); // #121316 matte obsidian charcoal
const COL_PANEL: COLORREF = rgb(24, 26, 31); // #181a1f footer & pill panel
const COL_INPUT_BG: COLORREF = rgb(13, 14, 17); // #0d0e11 recessed monospace tray
const COL_DIVIDER: COLORREF = rgb(41, 44, 52); // #292c34 subtle hairline steel
const COL_BORDER_HOV: COLORREF = rgb(74, 79, 94); // #4a4f5e hover outline

const COL_BRASS: COLORREF = rgb(226, 162, 72); // #e2a248 brushed brass accent
const COL_BRASS_HOV: COLORREF = rgb(240, 182, 94); // #f0b65e bright brass hover
const COL_BRASS_DOWN: COLORREF = rgb(200, 138, 52); // #c88a34 pressed brass
const COL_BRASS_TEXT: COLORREF = rgb(235, 182, 102);

const COL_SAGE: COLORREF = rgb(118, 198, 140); // #76c68c calm installed sage
const COL_SAGE_BTN: COLORREF = rgb(88, 172, 114);
const COL_SAGE_BTN_HOV: COLORREF = rgb(104, 190, 130);
const COL_SAGE_BTN_DOWN: COLORREF = rgb(72, 148, 96);

const COL_RUBY: COLORREF = rgb(196, 72, 72); // #c44848 uninstall ruby
const COL_RUBY_HOV: COLORREF = rgb(216, 90, 90);
const COL_RUBY_DOWN: COLORREF = rgb(168, 59, 59);

const COL_GHOST: COLORREF = rgb(30, 32, 39); // #1e2027 secondary steel button
const COL_GHOST_HOV: COLORREF = rgb(42, 45, 54);
const COL_GHOST_DOWN: COLORREF = rgb(25, 27, 33);
const COL_BTN_DISABLED: COLORREF = rgb(34, 37, 45);

const COL_INK_DARK: COLORREF = rgb(18, 19, 22); // dark ink on brass/sage CTAs
const COL_TEXT_BRIGHT: COLORREF = rgb(242, 239, 233); // #f2efe9 warm ivory
const COL_TEXT_MAIN: COLORREF = rgb(204, 201, 194); // #ccc9c2 readable body ivory
const COL_TEXT_MUTED: COLORREF = rgb(142, 140, 134); // #8e8c86 warm stone
const COL_TEXT_DIM: COLORREF = rgb(99, 101, 108);
const COL_DANGER_TEXT: COLORREF = rgb(232, 114, 114);

#[derive(Clone, Copy, PartialEq, Eq)]
enum UiPhase {
    ReadyInstall,
    ReadyUpdate,
    ReadyUninstall,
    Working,
    FinishedInstall,
    FinishedUpdate,
    FinishedUninstall,
}

#[derive(Clone)]
struct ProgressUpdate {
    percent: u32,
    message: String,
}

#[derive(Clone)]
struct DoneOutcome {
    success: bool,
    installed_now: bool,
    was_update: bool,
    message: String,
}

struct AppState {
    hwnd: HWND,
    dpi: u32,
    lang: Lang,
    steam_path: Option<PathBuf>,
    has_millennium: bool,
    has_plugin: bool,
    installed_plugin_version: Option<String>,
    update_available: bool,
    we_installed_millennium: bool,
    phase: UiPhase,
    progress_pct: u32,
    status_line: String,
    checkbox_checked: bool,

    pending_progress: Arc<Mutex<Option<ProgressUpdate>>>,
    pending_done: Arc<Mutex<Option<DoneOutcome>>>,

    btn_lang: HWND,
    btn_browse: HWND,
    chk_option: HWND,
    btn_primary: HWND,
    btn_secondary: HWND,

    hicon_emblem: HICON,
    font_hero: HFONT,
    font_label: HFONT,
    font_body: HFONT,
    font_btn: HFONT,
    font_small: HFONT,
    font_mono: HFONT,
}

impl AppState {
    fn scale(&self, px: i32) -> i32 {
        (px * self.dpi as i32 + 48) / 96
    }

    fn refresh_detection(&mut self) {
        let saved = load_install_state();
        if let Some(ref sp) = self.steam_path {
            self.has_millennium = detect_millennium(sp);
            self.has_plugin = detect_steam_roulette(sp);
            self.installed_plugin_version = if self.has_plugin {
                detect_installed_plugin_version(sp, saved.as_ref())
            } else {
                None
            };
            self.update_available = self.has_plugin
                && is_plugin_update_available(
                    self.installed_plugin_version.as_deref(),
                    PLUGIN_VERSION,
                );
            self.we_installed_millennium = saved
                .as_ref()
                .map(|s| s.installed_millennium && PathBuf::from(&s.steam_path) == *sp)
                .unwrap_or(false)
                && self.has_millennium;
        } else {
            self.has_millennium = false;
            self.has_plugin = false;
            self.installed_plugin_version = None;
            self.update_available = false;
            self.we_installed_millennium = false;
        }

        if self.phase != UiPhase::Working
            && self.phase != UiPhase::FinishedInstall
            && self.phase != UiPhase::FinishedUpdate
            && self.phase != UiPhase::FinishedUninstall
        {
            self.phase = if self.has_plugin && self.update_available {
                UiPhase::ReadyUpdate
            } else if self.has_plugin {
                UiPhase::ReadyUninstall
            } else {
                UiPhase::ReadyInstall
            };
            self.checkbox_checked = false;
            self.progress_pct = 0;
            self.status_line.clear();
        }
    }

    fn sync_controls(&mut self) {
        let t = texts(self.lang);
        unsafe {
            let title_w = to_wide(t.window_title);
            SetWindowTextW(self.hwnd, title_w.as_ptr());

            let lang_label = match self.lang {
                Lang::Ru => "RU / en",
                Lang::En => "ru / EN",
            };
            let lw = to_wide(lang_label);
            SetWindowTextW(self.btn_lang, lw.as_ptr());

            let bw = to_wide(t.browse_btn);
            SetWindowTextW(self.btn_browse, bw.as_ptr());

            let is_working = self.phase == UiPhase::Working;
            EnableWindow(self.btn_lang, if is_working { 0 } else { 1 });
            EnableWindow(self.btn_browse, if is_working { 0 } else { 1 });

            match self.phase {
                UiPhase::ReadyInstall => {
                    let cw = to_wide(t.consent_label);
                    SetWindowTextW(self.chk_option, cw.as_ptr());
                    ShowWindow(self.chk_option, SW_SHOW);
                    EnableWindow(self.chk_option, 1);
                }
                UiPhase::ReadyUninstall if self.we_installed_millennium => {
                    let cw = to_wide(t.uninstall_millennium_checkbox);
                    SetWindowTextW(self.chk_option, cw.as_ptr());
                    ShowWindow(self.chk_option, SW_SHOW);
                    EnableWindow(self.chk_option, 1);
                }
                _ => {
                    ShowWindow(self.chk_option, SW_HIDE);
                }
            }

            let valid_steam = self
                .steam_path
                .as_deref()
                .map(is_valid_steam_dir)
                .unwrap_or(false);

            match self.phase {
                UiPhase::ReadyInstall => {
                    let pw = to_wide(t.btn_install);
                    SetWindowTextW(self.btn_primary, pw.as_ptr());
                    EnableWindow(
                        self.btn_primary,
                        if valid_steam && self.checkbox_checked { 1 } else { 0 },
                    );
                    ShowWindow(self.btn_secondary, SW_HIDE);
                }
                UiPhase::ReadyUpdate => {
                    let upd = format_btn_update(self.lang);
                    let pw = to_wide(&upd);
                    SetWindowTextW(self.btn_primary, pw.as_ptr());
                    EnableWindow(self.btn_primary, if valid_steam { 1 } else { 0 });

                    let sw = to_wide(t.btn_uninstall);
                    SetWindowTextW(self.btn_secondary, sw.as_ptr());
                    ShowWindow(self.btn_secondary, SW_SHOW);
                    EnableWindow(self.btn_secondary, if valid_steam { 1 } else { 0 });
                }
                UiPhase::ReadyUninstall => {
                    let pw = to_wide(t.btn_uninstall);
                    SetWindowTextW(self.btn_primary, pw.as_ptr());
                    EnableWindow(self.btn_primary, if valid_steam { 1 } else { 0 });

                    let sw = to_wide(t.btn_reinstall_plugin);
                    SetWindowTextW(self.btn_secondary, sw.as_ptr());
                    ShowWindow(self.btn_secondary, SW_SHOW);
                    EnableWindow(self.btn_secondary, if valid_steam { 1 } else { 0 });
                }
                UiPhase::Working => {
                    let pw = to_wide(t.btn_working);
                    SetWindowTextW(self.btn_primary, pw.as_ptr());
                    EnableWindow(self.btn_primary, 0);
                    ShowWindow(self.btn_secondary, SW_HIDE);
                }
                UiPhase::FinishedInstall | UiPhase::FinishedUpdate => {
                    let pw = to_wide(t.btn_launch_steam);
                    SetWindowTextW(self.btn_primary, pw.as_ptr());
                    EnableWindow(self.btn_primary, 1);
                    let sw = to_wide(t.btn_close);
                    SetWindowTextW(self.btn_secondary, sw.as_ptr());
                    ShowWindow(self.btn_secondary, SW_SHOW);
                    EnableWindow(self.btn_secondary, 1);
                }
                UiPhase::FinishedUninstall => {
                    let pw = to_wide(t.btn_close);
                    SetWindowTextW(self.btn_primary, pw.as_ptr());
                    EnableWindow(self.btn_primary, 1);
                    ShowWindow(self.btn_secondary, SW_HIDE);
                }
            }

            InvalidateRect(self.hwnd, ptr::null(), 0);
            InvalidateRect(self.chk_option, ptr::null(), 0);
            InvalidateRect(self.btn_primary, ptr::null(), 0);
            InvalidateRect(self.btn_secondary, ptr::null(), 0);
            InvalidateRect(self.btn_lang, ptr::null(), 0);
            InvalidateRect(self.btn_browse, ptr::null(), 0);
        }
    }
}

fn msgbox_yes_no(owner: HWND, title: &str, body: &str, icon: u32) -> bool {
    let tw = to_wide(title);
    let bw = to_wide(body);
    unsafe { MessageBoxW(owner, bw.as_ptr(), tw.as_ptr(), MB_YESNO | icon) == IDYES }
}

fn msgbox_error(owner: HWND, title: &str, body: &str) {
    let tw = to_wide(title);
    let bw = to_wide(body);
    unsafe {
        MessageBoxW(owner, bw.as_ptr(), tw.as_ptr(), MB_OK | MB_ICONERROR);
    }
}

fn create_font(family: &str, dpi: u32, pt: i32, weight: i32) -> HFONT {
    let height = -((pt * dpi as i32 + 36) / 72);
    let face = to_wide(family);
    unsafe {
        CreateFontW(
            height,
            0,
            0,
            0,
            weight,
            0,
            0,
            0,
            DEFAULT_CHARSET as u32,
            OUT_TT_PRECIS as u32,
            CLIP_DEFAULT_PRECIS as u32,
            CLEARTYPE_QUALITY as u32,
            DEFAULT_PITCH as u32,
            face.as_ptr(),
        )
    }
}

fn send_progress(hwnd: HWND, slot: &Arc<Mutex<Option<ProgressUpdate>>>, percent: u32, msg: &str) {
    if let Ok(mut guard) = slot.lock() {
        *guard = Some(ProgressUpdate {
            percent: percent.min(100),
            message: msg.to_string(),
        });
    }
    unsafe {
        PostMessageW(hwnd, WM_APP_PROGRESS, 0, 0);
    }
}

fn send_done(
    hwnd: HWND,
    slot: &Arc<Mutex<Option<DoneOutcome>>>,
    success: bool,
    installed_now: bool,
    was_update: bool,
    msg: String,
) {
    if let Ok(mut guard) = slot.lock() {
        *guard = Some(DoneOutcome {
            success,
            installed_now,
            was_update,
            message: msg,
        });
    }
    unsafe {
        PostMessageW(hwnd, WM_APP_DONE, 0, 0);
    }
}

fn ensure_steam_closed_confirmed(
    hwnd: HWND,
    steam_path: &PathBuf,
    lang: Lang,
) -> Result<(), Option<String>> {
    if !is_steam_running() {
        return Ok(());
    }
    let t = texts(lang);
    if !msgbox_yes_no(
        hwnd,
        t.confirm_close_steam_title,
        t.confirm_close_steam_body,
        MB_ICONQUESTION,
    ) {
        return Err(None);
    }
    if graceful_shutdown_steam(steam_path, Duration::from_secs(8)) {
        return Ok(());
    }
    if !msgbox_yes_no(
        hwnd,
        t.confirm_close_steam_title,
        t.confirm_force_close_body,
        MB_ICONWARNING,
    ) {
        return Err(None);
    }
    if force_close_steam() {
        Ok(())
    } else {
        Err(Some(
            "Steam is still running. Please close Steam manually and retry.".to_string(),
        ))
    }
}

fn start_install_worker(state: &mut AppState, plugin_only_override: bool, is_update: bool) {
    let Some(steam_path) = state.steam_path.clone() else {
        let t = texts(state.lang);
        msgbox_error(state.hwnd, t.err_title, t.err_no_steam);
        return;
    };
    let lang = state.lang;
    let t = texts(lang);

    if !is_valid_steam_dir(&steam_path) {
        msgbox_error(state.hwnd, t.err_title, t.err_invalid_steam_folder);
        return;
    }

    if !probe_write_access(&steam_path) {
        if msgbox_yes_no(
            state.hwnd,
            t.elevation_title,
            t.elevation_body,
            MB_ICONWARNING,
        ) {
            if let Err(e) = relaunch_elevated() {
                msgbox_error(state.hwnd, t.err_title, &e);
            } else {
                unsafe {
                    DestroyWindow(state.hwnd);
                }
            }
        }
        return;
    }

    let hwnd_raw = state.hwnd as isize;
    let prog_slot = Arc::clone(&state.pending_progress);
    let done_slot = Arc::clone(&state.pending_done);
    let already_has_millennium = detect_millennium(&steam_path);
    let need_millennium = !already_has_millennium && !plugin_only_override;
    let prev_state = load_install_state();

    state.phase = UiPhase::Working;
    state.progress_pct = 5;
    state.status_line = if need_millennium {
        t.step_checking_release.to_string()
    } else if is_update {
        t.step_updating_plugin.to_string()
    } else {
        t.step_installing_plugin.to_string()
    };
    state.sync_controls();

    thread::spawn(move || {
        let hwnd = hwnd_raw as HWND;
        let t = texts(lang);

        let result: Result<Option<String>, Option<String>> = (|| {
            let mut installed_millennium_ver: Option<String> = None;

            if need_millennium {
                send_progress(hwnd, &prog_slot, 8, t.step_checking_release);
                let json = http::https_get_text(MILLENNIUM_RELEASES_LATEST_API).map_err(Some)?;
                let rel = parse_latest_release(&json).map_err(Some)?;

                if is_newer_than_verified(&rel.tag_name) {
                    let warn_body =
                        format_newer_version_warning(lang, &rel.tag_name, LAST_VERIFIED_VERSION);
                    if !msgbox_yes_no(
                        hwnd,
                        t.confirm_newer_millennium_title,
                        &warn_body,
                        MB_ICONWARNING,
                    ) {
                        return Err(None);
                    }
                }

                send_progress(hwnd, &prog_slot, 15, t.step_downloading);
                let sha_text = http::https_get_text(&rel.sha256_url).map_err(Some)?;
                let expected_file_sha =
                    parse_sha256_file(&sha_text, &rel.zip_filename).map_err(Some)?;

                if let Some(ref api_sha) = rel.zip_api_sha256 {
                    if !constant_time_eq_hex(api_sha, &expected_file_sha) {
                        return Err(Some(
                            "Checksum mismatch between GitHub API digest and official .sha256 file. Aborted."
                                .to_string(),
                        ));
                    }
                }

                let prog_dl = Arc::clone(&prog_slot);
                let step_dl = t.step_downloading;
                let zip_bytes = http::https_get_bytes(&rel.zip_url, |done, total| {
                    let pct = match total {
                        Some(tot) if tot > 0 => 15 + ((done * 45) / tot) as u32,
                        _ => 35,
                    };
                    send_progress(hwnd, &prog_dl, pct, step_dl);
                })
                .map_err(Some)?;

                send_progress(hwnd, &prog_slot, 64, t.step_verifying_hash);
                let actual_sha = compute_sha256_hex(&zip_bytes);
                if !constant_time_eq_hex(&actual_sha, &expected_file_sha) {
                    return Err(Some(format!(
                        "SHA-256 verification failed!\nExpected: {expected_file_sha}\nActual: {actual_sha}"
                    )));
                }

                send_progress(hwnd, &prog_slot, 70, t.step_verifying_archive);
                millennium::validate_zip_manifest(&zip_bytes).map_err(Some)?;

                if is_steam_running() {
                    send_progress(hwnd, &prog_slot, 74, t.step_closing_steam);
                    ensure_steam_closed_confirmed(hwnd, &steam_path, lang)?;
                }

                send_progress(hwnd, &prog_slot, 78, t.step_verifying_signature);
                send_progress(hwnd, &prog_slot, 82, t.step_installing_millennium);
                extract_and_verify_millennium(&zip_bytes, &steam_path, true).map_err(Some)?;
                installed_millennium_ver = Some(rel.tag_name);
            } else if is_steam_running() {
                send_progress(hwnd, &prog_slot, 45, t.step_closing_steam);
                ensure_steam_closed_confirmed(hwnd, &steam_path, lang)?;
            }

            send_progress(
                hwnd,
                &prog_slot,
                90,
                if is_update {
                    t.step_updating_plugin
                } else {
                    t.step_installing_plugin
                },
            );
            install_plugin_star(&steam_path, EMBEDDED_PLUGIN_STAR).map_err(Some)?;
            let cfg_path = steam_path.join("millennium").join("config").join("config.json");
            enable_plugin_in_config(&cfg_path, PLUGIN_ID).map_err(Some)?;

            let installed_millennium_flag = installed_millennium_ver.is_some()
                || prev_state
                    .as_ref()
                    .map(|s| s.installed_millennium && PathBuf::from(&s.steam_path) == steam_path)
                    .unwrap_or(false);
            let saved_ver = installed_millennium_ver
                .or_else(|| prev_state.and_then(|s| s.millennium_version));

            let new_state = InstallState {
                installed_millennium: installed_millennium_flag,
                millennium_version: saved_ver,
                steam_path: steam_path.to_string_lossy().to_string(),
                plugin_version: PLUGIN_VERSION.to_string(),
            };
            let _ = save_install_state(&new_state);

            let done_msg = if is_update {
                format_done_update_msg(lang)
            } else {
                t.done_install_msg.to_string()
            };
            send_progress(hwnd, &prog_slot, 100, &done_msg);
            Ok(Some(done_msg))
        })();

        match result {
            Ok(Some(msg)) => send_done(hwnd, &done_slot, true, true, is_update, msg),
            Ok(None) => send_done(hwnd, &done_slot, false, false, false, t.cancelled_msg.to_string()),
            Err(None) => send_done(hwnd, &done_slot, false, false, false, t.cancelled_msg.to_string()),
            Err(Some(err)) => {
                msgbox_error(hwnd, t.err_title, &err);
                send_done(hwnd, &done_slot, false, false, false, err);
            }
        }
    });
}

fn start_uninstall_worker(state: &mut AppState) {
    let Some(steam_path) = state.steam_path.clone() else {
        let t = texts(state.lang);
        msgbox_error(state.hwnd, t.err_title, t.err_no_steam);
        return;
    };
    let lang = state.lang;
    let t = texts(lang);

    if !probe_write_access(&steam_path) {
        if msgbox_yes_no(
            state.hwnd,
            t.elevation_title,
            t.elevation_body,
            MB_ICONWARNING,
        ) {
            if let Err(e) = relaunch_elevated() {
                msgbox_error(state.hwnd, t.err_title, &e);
            } else {
                unsafe {
                    DestroyWindow(state.hwnd);
                }
            }
        }
        return;
    }

    let mut remove_millennium = state.we_installed_millennium && state.checkbox_checked;
    if remove_millennium && has_other_millennium_addons(&steam_path) {
        if !msgbox_yes_no(
            state.hwnd,
            t.confirm_other_addons_title,
            t.confirm_other_addons_body,
            MB_ICONWARNING,
        ) {
            remove_millennium = false;
        }
    }

    let hwnd_raw = state.hwnd as isize;
    let prog_slot = Arc::clone(&state.pending_progress);
    let done_slot = Arc::clone(&state.pending_done);

    state.phase = UiPhase::Working;
    state.progress_pct = 15;
    state.status_line = t.step_removing_plugin.to_string();
    state.sync_controls();

    thread::spawn(move || {
        let hwnd = hwnd_raw as HWND;
        let t = texts(lang);

        let result: Result<String, Option<String>> = (|| {
            if is_steam_running() {
                send_progress(hwnd, &prog_slot, 25, t.step_closing_steam);
                ensure_steam_closed_confirmed(hwnd, &steam_path, lang)?;
            }

            send_progress(hwnd, &prog_slot, 55, t.step_removing_plugin);
            let cfg_path = steam_path.join("millennium").join("config").join("config.json");
            disable_plugin_in_config(&cfg_path, PLUGIN_ID).map_err(Some)?;
            uninstall_plugin_star(&steam_path).map_err(Some)?;

            if remove_millennium {
                send_progress(hwnd, &prog_slot, 82, t.step_removing_millennium);
                uninstall_millennium_files(&steam_path).map_err(Some)?;
                clear_install_state();
                send_progress(hwnd, &prog_slot, 100, t.done_uninstall_all_msg);
                Ok(t.done_uninstall_all_msg.to_string())
            } else {
                clear_install_state();
                send_progress(hwnd, &prog_slot, 100, t.done_uninstall_plugin_msg);
                Ok(t.done_uninstall_plugin_msg.to_string())
            }
        })();

        match result {
            Ok(msg) => send_done(hwnd, &done_slot, true, false, false, msg),
            Err(None) => send_done(hwnd, &done_slot, false, false, false, t.cancelled_msg.to_string()),
            Err(Some(err)) => {
                msgbox_error(hwnd, t.err_title, &err);
                send_done(hwnd, &done_slot, false, false, false, err);
            }
        }
    });
}

unsafe fn draw_round_box(
    hdc: HDC,
    rc: &RECT,
    fill: COLORREF,
    border: COLORREF,
    radius: i32,
) {
    let br = CreateSolidBrush(fill);
    let pen = CreatePen(PS_SOLID, 1, border);
    let old_b = SelectObject(hdc, br as _);
    let old_p = SelectObject(hdc, pen as _);
    RoundRect(hdc, rc.left, rc.top, rc.right, rc.bottom, radius, radius);
    SelectObject(hdc, old_b);
    SelectObject(hdc, old_p);
    DeleteObject(br as _);
    DeleteObject(pen as _);
}

unsafe extern "system" fn hover_button_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match msg {
        WM_MOUSEMOVE => {
            let cur = hwnd as isize;
            if HOVERED_CTRL.swap(cur, Ordering::Relaxed) != cur {
                let mut tme = TRACKMOUSEEVENT {
                    cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32,
                    dwFlags: TME_LEAVE,
                    hwndTrack: hwnd,
                    dwHoverTime: 0,
                };
                TrackMouseEvent(&mut tme);
                InvalidateRect(hwnd, ptr::null(), 0);
            }
        }
        WM_MOUSELEAVE => {
            if HOVERED_CTRL
                .compare_exchange(hwnd as isize, 0, Ordering::Relaxed, Ordering::Relaxed)
                .is_ok()
            {
                InvalidateRect(hwnd, ptr::null(), 0);
            }
        }
        WM_SETCURSOR => {
            if IsWindowEnabled(hwnd) != 0 {
                SetCursor(LoadCursorW(ptr::null_mut(), IDC_HAND));
                return 1;
            }
        }
        _ => {}
    }

    let orig = ORIG_BTN_PROC.load(Ordering::Relaxed);
    if orig != 0 {
        let proc: WNDPROC = std::mem::transmute(orig);
        CallWindowProcW(proc, hwnd, msg, wparam, lparam)
    } else {
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }
}

unsafe fn install_hover_subclass(ctrl: HWND) {
    let prev = SetWindowLongPtrW(
        ctrl,
        GWLP_WNDPROC,
        hover_button_proc as *const () as usize as isize,
    );
    let _ = ORIG_BTN_PROC.compare_exchange(0, prev, Ordering::Relaxed, Ordering::Relaxed);
}

unsafe fn draw_owner_checkbox(state: &AppState, dis: &DRAWITEMSTRUCT, hovered: bool) {
    let hdc = dis.hDC;
    let rc = dis.rcItem;

    let bg = CreateSolidBrush(COL_CANVAS);
    FillRect(hdc, &rc, bg);
    DeleteObject(bg as _);

    let box_sz = state.scale(15);
    let box_top = rc.top + ((rc.bottom - rc.top) - box_sz) / 2;
    let box_rc = RECT {
        left: rc.left,
        top: box_top,
        right: rc.left + box_sz,
        bottom: box_top + box_sz,
    };

    let fill_col = if state.checkbox_checked {
        COL_BRASS
    } else {
        COL_INPUT_BG
    };
    let border_col = if state.checkbox_checked {
        COL_BRASS
    } else if hovered {
        COL_BRASS_TEXT
    } else {
        COL_DIVIDER
    };

    draw_round_box(hdc, &box_rc, fill_col, border_col, state.scale(4));

    if state.checkbox_checked {
        let chk_pen = CreatePen(PS_SOLID, state.scale(2).max(2), COL_INK_DARK);
        let old_cp = SelectObject(hdc, chk_pen as _);
        MoveToEx(
            hdc,
            box_rc.left + state.scale(3),
            box_rc.top + state.scale(7),
            ptr::null_mut(),
        );
        LineTo(
            hdc,
            box_rc.left + state.scale(6),
            box_rc.top + state.scale(11),
        );
        LineTo(
            hdc,
            box_rc.left + state.scale(12),
            box_rc.top + state.scale(4),
        );
        SelectObject(hdc, old_cp);
        DeleteObject(chk_pen as _);
    }

    let mut label = vec![0u16; 256];
    let len = GetWindowTextW(dis.hwndItem, label.as_mut_ptr(), label.len() as i32);

    SetBkMode(hdc, TRANSPARENT as i32);
    SetTextColor(
        hdc,
        if hovered {
            COL_TEXT_BRIGHT
        } else {
            COL_TEXT_MAIN
        },
    );
    let old_f = SelectObject(hdc, state.font_small as _);
    let mut text_rc = RECT {
        left: box_rc.right + state.scale(9),
        top: rc.top,
        right: rc.right,
        bottom: rc.bottom,
    };
    DrawTextW(
        hdc,
        label.as_ptr(),
        len,
        &mut text_rc,
        DT_LEFT | DT_VCENTER | DT_SINGLELINE,
    );
    SelectObject(hdc, old_f);
}

unsafe fn draw_owner_button(state: &AppState, dis: &DRAWITEMSTRUCT) {
    let hovered = HOVERED_CTRL.load(Ordering::Relaxed) == (dis.hwndItem as isize);
    if dis.CtlID as isize == ID_CHK_OPTION {
        draw_owner_checkbox(state, dis, hovered);
        return;
    }

    let hdc = dis.hDC;
    let rc = dis.rcItem;
    let disabled = (dis.itemState & ODS_DISABLED) != 0;
    let pressed = (dis.itemState & ODS_SELECTED) != 0;
    let rad = state.scale(5);

    let mut label = vec![0u16; 128];
    let len = GetWindowTextW(dis.hwndItem, label.as_mut_ptr(), label.len() as i32);

    // Language switch pill in top-right of canvas
    if dis.CtlID as isize == ID_BTN_LANG {
        let canvas_br = CreateSolidBrush(COL_CANVAS);
        FillRect(hdc, &rc, canvas_br);
        DeleteObject(canvas_br as _);

        let fill = if pressed { COL_INPUT_BG } else { COL_PANEL };
        let border = if hovered && !disabled {
            COL_BRASS
        } else {
            COL_DIVIDER
        };
        draw_round_box(hdc, &rc, fill, border, state.scale(6));

        SetBkMode(hdc, TRANSPARENT as i32);
        SetTextColor(
            hdc,
            if disabled {
                COL_TEXT_DIM
            } else if hovered {
                COL_BRASS_TEXT
            } else {
                COL_TEXT_MUTED
            },
        );
        let old_f = SelectObject(hdc, state.font_mono as _);
        let mut trc = rc;
        DrawTextW(
            hdc,
            label.as_ptr(),
            len,
            &mut trc,
            DT_CENTER | DT_VCENTER | DT_SINGLELINE,
        );
        SelectObject(hdc, old_f);
        return;
    }

    // Clear corners to the underlying surface color (footer panel or main canvas)
    let parent_bg = if dis.CtlID as isize == ID_BTN_BROWSE {
        COL_CANVAS
    } else {
        COL_PANEL
    };
    let bg_br = CreateSolidBrush(parent_bg);
    FillRect(hdc, &rc, bg_br);
    DeleteObject(bg_br as _);

    // Primary CTA button (Brushed Brass for Install, Ruby for Uninstall, Sage for Launch)
    if dis.CtlID as isize == ID_BTN_PRIMARY {
        let (fill, border, text_col) = if disabled {
            (COL_BTN_DISABLED, COL_DIVIDER, COL_TEXT_DIM)
        } else {
            match state.phase {
                UiPhase::ReadyUninstall => {
                    let f = if pressed {
                        COL_RUBY_DOWN
                    } else if hovered {
                        COL_RUBY_HOV
                    } else {
                        COL_RUBY
                    };
                    (f, f, COL_TEXT_BRIGHT)
                }
                UiPhase::FinishedInstall | UiPhase::FinishedUpdate => {
                    let f = if pressed {
                        COL_SAGE_BTN_DOWN
                    } else if hovered {
                        COL_SAGE_BTN_HOV
                    } else {
                        COL_SAGE_BTN
                    };
                    (f, f, COL_INK_DARK)
                }
                UiPhase::FinishedUninstall => {
                    let f = if pressed {
                        COL_GHOST_DOWN
                    } else if hovered {
                        COL_GHOST_HOV
                    } else {
                        COL_GHOST
                    };
                    (f, COL_BORDER_HOV, COL_TEXT_BRIGHT)
                }
                _ => {
                    let f = if pressed {
                        COL_BRASS_DOWN
                    } else if hovered {
                        COL_BRASS_HOV
                    } else {
                        COL_BRASS
                    };
                    (f, f, COL_INK_DARK)
                }
            }
        };

        draw_round_box(hdc, &rc, fill, border, rad);

        SetBkMode(hdc, TRANSPARENT as i32);
        SetTextColor(hdc, text_col);
        let old_f = SelectObject(hdc, state.font_btn as _);
        let mut trc = rc;
        if pressed && !disabled {
            trc.top += 1;
            trc.bottom += 1;
        }
        DrawTextW(
            hdc,
            label.as_ptr(),
            len,
            &mut trc,
            DT_CENTER | DT_VCENTER | DT_SINGLELINE,
        );
        SelectObject(hdc, old_f);
        return;
    }

    // Secondary flat steel buttons (Browse, Reinstall, Close)
    let fill = if disabled {
        COL_BTN_DISABLED
    } else if pressed {
        COL_GHOST_DOWN
    } else if hovered {
        COL_GHOST_HOV
    } else {
        COL_GHOST
    };
    let border = if hovered && !disabled {
        COL_BORDER_HOV
    } else {
        COL_DIVIDER
    };
    draw_round_box(hdc, &rc, fill, border, rad);

    SetBkMode(hdc, TRANSPARENT as i32);
    SetTextColor(
        hdc,
        if disabled {
            COL_TEXT_DIM
        } else if hovered {
            COL_TEXT_BRIGHT
        } else {
            COL_TEXT_MAIN
        },
    );
    let old_f = SelectObject(hdc, state.font_small as _);
    let mut trc = rc;
    if pressed && !disabled {
        trc.top += 1;
        trc.bottom += 1;
    }
    DrawTextW(
        hdc,
        label.as_ptr(),
        len,
        &mut trc,
        DT_CENTER | DT_VCENTER | DT_SINGLELINE,
    );
    SelectObject(hdc, old_f);
}

unsafe fn draw_divider(hdc: HDC, left: i32, right: i32, y: i32) {
    let br = CreateSolidBrush(COL_DIVIDER);
    let rc = RECT {
        left,
        top: y,
        right,
        bottom: y + 1,
    };
    FillRect(hdc, &rc, br);
    DeleteObject(br as _);
}

unsafe fn paint_window(state: &AppState) {
    let mut ps: PAINTSTRUCT = std::mem::zeroed();
    let real_hdc = BeginPaint(state.hwnd, &mut ps);
    let mut client: RECT = std::mem::zeroed();
    GetClientRect(state.hwnd, &mut client);

    // Double-buffered painting -> zero flicker
    let mem_dc = CreateCompatibleDC(real_hdc);
    let mem_bmp = CreateCompatibleBitmap(real_hdc, client.right, client.bottom);
    let old_bmp = SelectObject(mem_dc, mem_bmp as _);
    let hdc = mem_dc;

    let s = |v: i32| state.scale(v);
    let t = texts(state.lang);
    let pad = s(24);
    let content_r = client.right - pad;
    let footer_y = client.bottom - s(64);

    // 1. Matte obsidian canvas
    let canvas_br = CreateSolidBrush(COL_CANVAS);
    FillRect(hdc, &client, canvas_br);
    DeleteObject(canvas_br as _);

    // 2. Signature 2px brushed-brass top hairline
    let top_rule = RECT {
        left: 0,
        top: 0,
        right: client.right,
        bottom: s(2).max(2),
    };
    let brass_br = CreateSolidBrush(COL_BRASS);
    FillRect(hdc, &top_rule, brass_br);
    DeleteObject(brass_br as _);

    // 3. Machined footer tray (#181a1f)
    let ftr_rc = RECT {
        left: 0,
        top: footer_y,
        right: client.right,
        bottom: client.bottom,
    };
    let ftr_br = CreateSolidBrush(COL_PANEL);
    FillRect(hdc, &ftr_rc, ftr_br);
    DeleteObject(ftr_br as _);
    draw_divider(hdc, 0, client.right, footer_y);

    SetBkMode(hdc, TRANSPARENT as i32);

    // 4. Dynamic Hero Row (NO redundant copy of window title!)
    if !state.hicon_emblem.is_null() {
        let icon_sz = s(36);
        DrawIconEx(
            hdc,
            pad,
            s(19),
            state.hicon_emblem,
            icon_sz,
            icon_sz,
            0,
            ptr::null_mut(),
            DI_NORMAL,
        );
    }

    let hero_title = match state.phase {
        UiPhase::ReadyInstall => t.hero_ready_install,
        UiPhase::ReadyUpdate => t.hero_ready_update,
        UiPhase::ReadyUninstall => t.hero_ready_uninstall,
        UiPhase::Working => t.hero_working,
        UiPhase::FinishedInstall => t.hero_done_install,
        UiPhase::FinishedUpdate => t.hero_done_update,
        UiPhase::FinishedUninstall => t.hero_done_uninstall,
    };

    let old_f = SelectObject(hdc, state.font_hero as _);
    SetTextColor(hdc, COL_TEXT_BRIGHT);
    let mut rc_hero = RECT {
        left: pad + s(48),
        top: s(17),
        right: content_r - s(76),
        bottom: s(40),
    };
    let hero_w = to_wide(hero_title);
    DrawTextW(
        hdc,
        hero_w.as_ptr(),
        -1,
        &mut rc_hero,
        DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS,
    );

    SelectObject(hdc, state.font_small as _);
    SetTextColor(hdc, COL_TEXT_MUTED);
    let mut rc_sub = RECT {
        left: pad + s(48),
        top: s(40),
        right: content_r - s(76),
        bottom: s(58),
    };
    let sub_str = format_hero_subtitle(state.lang);
    let sub_w = to_wide(&sub_str);
    DrawTextW(
        hdc,
        sub_w.as_ptr(),
        -1,
        &mut rc_sub,
        DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS,
    );

    draw_divider(hdc, pad, content_r, s(72));

    // 5. Steam folder (sentence-case label + monospace recessed tray)
    SelectObject(hdc, state.font_label as _);
    SetTextColor(hdc, COL_TEXT_MUTED);
    let mut rc_sec = RECT {
        left: pad,
        top: s(85),
        right: content_r,
        bottom: s(102),
    };
    let sec_w = to_wide(t.section_steam);
    DrawTextW(hdc, sec_w.as_ptr(), -1, &mut rc_sec, DT_LEFT | DT_SINGLELINE);

    let input_rc = RECT {
        left: pad,
        top: s(106),
        right: content_r - s(98),
        bottom: s(136),
    };
    draw_round_box(hdc, &input_rc, COL_INPUT_BG, COL_DIVIDER, s(5));

    SelectObject(hdc, state.font_mono as _);
    let path_str = state
        .steam_path
        .as_ref()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|| t.steam_not_found.to_string());
    SetTextColor(
        hdc,
        if state.steam_path.is_some() {
            COL_TEXT_BRIGHT
        } else {
            COL_DANGER_TEXT
        },
    );
    let mut rc_path = RECT {
        left: input_rc.left + s(11),
        top: input_rc.top,
        right: input_rc.right - s(8),
        bottom: input_rc.bottom,
    };
    let path_w = to_wide(&path_str);
    DrawTextW(
        hdc,
        path_w.as_ptr(),
        -1,
        &mut rc_path,
        DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS,
    );

    // 6. Compact 2-row status readout (Steam Roulette first, loader second)
    let row1_y = s(150);
    let row2_y = s(174);
    let col_val_x = pad + s(124);

    SelectObject(hdc, state.font_small as _);
    SetTextColor(hdc, COL_TEXT_MUTED);
    let mut r1_l = RECT {
        left: pad,
        top: row1_y,
        right: col_val_x - s(8),
        bottom: row1_y + s(20),
    };
    let l1_w = to_wide(t.label_plugin);
    DrawTextW(hdc, l1_w.as_ptr(), -1, &mut r1_l, DT_LEFT | DT_VCENTER | DT_SINGLELINE);

    let (plugin_val_col, plugin_val_str) = if state.has_plugin && state.update_available {
        let from_ver = state.installed_plugin_version.as_deref().unwrap_or("1.0.0");
        (COL_BRASS_TEXT, format_plugin_update_row(from_ver))
    } else if state.has_plugin {
        (
            COL_SAGE,
            format_plugin_present(state.lang, state.installed_plugin_version.as_deref()),
        )
    } else {
        (COL_TEXT_MAIN, t.val_plugin_missing.to_string())
    };
    SetTextColor(hdc, plugin_val_col);
    let mut r1_v = RECT {
        left: col_val_x,
        top: row1_y,
        right: content_r,
        bottom: row1_y + s(20),
    };
    let v1_w = to_wide(&plugin_val_str);
    DrawTextW(hdc, v1_w.as_ptr(), -1, &mut r1_v, DT_LEFT | DT_VCENTER | DT_SINGLELINE);

    SetTextColor(hdc, COL_TEXT_MUTED);
    let mut r2_l = RECT {
        left: pad,
        top: row2_y,
        right: col_val_x - s(8),
        bottom: row2_y + s(20),
    };
    let l2_w = to_wide(t.label_loader);
    DrawTextW(hdc, l2_w.as_ptr(), -1, &mut r2_l, DT_LEFT | DT_VCENTER | DT_SINGLELINE);

    SetTextColor(
        hdc,
        if state.has_millennium {
            COL_SAGE
        } else {
            COL_BRASS_TEXT
        },
    );
    let mut r2_v = RECT {
        left: col_val_x,
        top: row2_y,
        right: content_r,
        bottom: row2_y + s(20),
    };
    let v2_w = to_wide(if state.has_millennium {
        t.val_loader_present
    } else {
        t.val_loader_missing
    });
    DrawTextW(
        hdc,
        v2_w.as_ptr(),
        -1,
        &mut r2_v,
        DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS,
    );

    draw_divider(hdc, pad, content_r, s(208));

    // 7. Plain-language explanation with brass vertical rule matched to exact text height
    let note_top = s(220);
    let note_bot = s(292);
    SelectObject(hdc, state.font_body as _);
    SetTextColor(hdc, COL_TEXT_MAIN);
    let explain_owned: String;
    let explain = match state.phase {
        UiPhase::FinishedInstall | UiPhase::FinishedUpdate | UiPhase::FinishedUninstall => {
            state.status_line.as_str()
        }
        UiPhase::ReadyUpdate => {
            let from_ver = state.installed_plugin_version.as_deref().unwrap_or("1.0.0");
            explain_owned = format_explain_update(state.lang, from_ver);
            explain_owned.as_str()
        }
        UiPhase::ReadyUninstall => t.explain_installed,
        _ => {
            if state.has_millennium {
                t.explain_plugin_only
            } else {
                t.explain_fresh_install
            }
        }
    };
    let exp_w = to_wide(explain);
    let mut rc_calc = RECT {
        left: pad + s(13),
        top: note_top,
        right: content_r,
        bottom: note_bot,
    };
    DrawTextW(hdc, exp_w.as_ptr(), -1, &mut rc_calc, DT_WORDBREAK | 0x00000400 /* DT_CALCRECT */);
    let bar_bot = rc_calc.bottom.min(note_bot).max(note_top + s(18));

    let accent_bar = RECT {
        left: pad,
        top: note_top + s(2),
        right: pad + s(2).max(2),
        bottom: bar_bot - s(1),
    };
    let accent_col = match state.phase {
        UiPhase::FinishedInstall | UiPhase::FinishedUpdate | UiPhase::FinishedUninstall => COL_SAGE,
        _ => COL_BRASS,
    };
    let acc_br = CreateSolidBrush(accent_col);
    FillRect(hdc, &accent_bar, acc_br);
    DeleteObject(acc_br as _);

    let mut rc_exp = RECT {
        left: pad + s(13),
        top: note_top,
        right: content_r,
        bottom: note_bot,
    };
    DrawTextW(hdc, exp_w.as_ptr(), -1, &mut rc_exp, DT_WORDBREAK);

    // 8. Progress bar while working (or status line on cancel/error)
    let show_bar = state.phase == UiPhase::Working
        || (!state.status_line.is_empty()
            && state.phase != UiPhase::FinishedInstall
            && state.phase != UiPhase::FinishedUpdate
            && state.phase != UiPhase::FinishedUninstall);
    if show_bar {
        SelectObject(hdc, state.font_small as _);
        SetTextColor(hdc, COL_TEXT_MUTED);
        let mut rc_st = RECT {
            left: pad,
            top: footer_y - s(38),
            right: content_r,
            bottom: footer_y - s(20),
        };
        let st_w = to_wide(&state.status_line);
        DrawTextW(
            hdc,
            st_w.as_ptr(),
            -1,
            &mut rc_st,
            DT_LEFT | DT_SINGLELINE | DT_END_ELLIPSIS,
        );

        let bar_rc = RECT {
            left: pad,
            top: footer_y - s(16),
            right: content_r,
            bottom: footer_y - s(8),
        };
        draw_round_box(hdc, &bar_rc, COL_INPUT_BG, COL_DIVIDER, s(4));

        if state.progress_pct > 0 {
            let fill_w =
                ((bar_rc.right - bar_rc.left - 2) as u64 * state.progress_pct as u64 / 100) as i32;
            if fill_w > 0 {
                let fill_rc = RECT {
                    left: bar_rc.left + 1,
                    top: bar_rc.top + 1,
                    right: (bar_rc.left + 1 + fill_w).min(bar_rc.right - 1),
                    bottom: bar_rc.bottom - 1,
                };
                draw_round_box(hdc, &fill_rc, COL_BRASS, COL_BRASS, s(3));
            }
        }
    }

    SelectObject(hdc, old_f);
    BitBlt(real_hdc, 0, 0, client.right, client.bottom, mem_dc, 0, 0, SRCCOPY);
    SelectObject(mem_dc, old_bmp);
    DeleteObject(mem_bmp as _);
    DeleteDC(mem_dc);
    EndPaint(state.hwnd, &ps);
}

unsafe extern "system" fn wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    let ptr = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut AppState;
    if ptr.is_null() {
        return DefWindowProcW(hwnd, msg, wparam, lparam);
    }
    let state = &mut *ptr;

    match msg {
        WM_ERASEBKGND => 1,
        WM_PAINT => {
            paint_window(state);
            0
        }
        WM_DRAWITEM => {
            let dis = &*(lparam as *const DRAWITEMSTRUCT);
            draw_owner_button(state, dis);
            1
        }
        WM_COMMAND => {
            let id = (wparam & 0xFFFF) as isize;
            match id {
                ID_BTN_LANG => {
                    state.lang = state.lang.toggle();
                    state.sync_controls();
                }
                ID_BTN_BROWSE => {
                    let prompt = texts(state.lang).pick_steam_prompt;
                    if let Some(chosen) = pick_folder_dialog(hwnd, prompt) {
                        if is_valid_steam_dir(&chosen) {
                            state.steam_path = Some(chosen);
                            state.phase = UiPhase::ReadyInstall;
                            state.refresh_detection();
                            state.sync_controls();
                        } else {
                            let t = texts(state.lang);
                            msgbox_error(hwnd, t.err_title, t.err_invalid_steam_folder);
                        }
                    }
                }
                ID_CHK_OPTION => {
                    state.checkbox_checked = !state.checkbox_checked;
                    state.sync_controls();
                }
                ID_BTN_PRIMARY => match state.phase {
                    UiPhase::ReadyInstall => start_install_worker(state, false, false),
                    UiPhase::ReadyUpdate => start_install_worker(state, true, true),
                    UiPhase::ReadyUninstall => start_uninstall_worker(state),
                    UiPhase::FinishedInstall | UiPhase::FinishedUpdate => {
                        if let Some(ref sp) = state.steam_path {
                            let _ = launch_steam(sp);
                        }
                        DestroyWindow(hwnd);
                    }
                    UiPhase::FinishedUninstall => {
                        DestroyWindow(hwnd);
                    }
                    UiPhase::Working => {}
                },
                ID_BTN_SECONDARY => match state.phase {
                    UiPhase::ReadyUpdate => start_uninstall_worker(state),
                    UiPhase::ReadyUninstall => start_install_worker(state, true, false),
                    UiPhase::FinishedInstall | UiPhase::FinishedUpdate => {
                        DestroyWindow(hwnd);
                    }
                    _ => {}
                },
                _ => {}
            }
            0
        }
        WM_APP_PROGRESS => {
            if let Ok(mut guard) = state.pending_progress.lock() {
                if let Some(upd) = guard.take() {
                    state.progress_pct = upd.percent;
                    state.status_line = upd.message;
                }
            }
            InvalidateRect(hwnd, ptr::null(), 0);
            0
        }
        WM_APP_DONE => {
            let done = state.pending_done.lock().ok().and_then(|mut g| g.take());
            if let Some(outcome) = done {
                if outcome.success {
                    state.status_line = outcome.message;
                    state.progress_pct = 100;
                    state.phase = if outcome.installed_now && outcome.was_update {
                        UiPhase::FinishedUpdate
                    } else if outcome.installed_now {
                        UiPhase::FinishedInstall
                    } else {
                        UiPhase::FinishedUninstall
                    };
                    state.refresh_detection();
                } else {
                    state.progress_pct = 0;
                    state.phase = UiPhase::ReadyInstall;
                    state.refresh_detection();
                    state.status_line = outcome.message;
                }
                state.sync_controls();
            }
            0
        }
        WM_DESTROY => {
            DeleteObject(state.font_hero as _);
            DeleteObject(state.font_label as _);
            DeleteObject(state.font_body as _);
            DeleteObject(state.font_btn as _);
            DeleteObject(state.font_small as _);
            DeleteObject(state.font_mono as _);
            PostQuitMessage(0);
            0
        }
        _ => DefWindowProcW(hwnd, msg, wparam, lparam),
    }
}

fn main() {
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);

        let icc = INITCOMMONCONTROLSEX {
            dwSize: std::mem::size_of::<INITCOMMONCONTROLSEX>() as u32,
            dwICC: ICC_STANDARD_CLASSES,
        };
        InitCommonControlsEx(&icc);

        let hinstance: HINSTANCE = GetModuleHandleW(ptr::null());
        let class_name = to_wide("SteamRouletteSetupWindow");

        let hicon_emblem = LoadImageW(hinstance, 101 as *const u16, IMAGE_ICON, 48, 48, 0);
        let hicon = LoadImageW(hinstance, 101 as *const u16, IMAGE_ICON, 32, 32, LR_DEFAULTSIZE);
        let hicon_sm = LoadImageW(hinstance, 101 as *const u16, IMAGE_ICON, 16, 16, 0);

        let wc = WNDCLASSEXW {
            cbSize: std::mem::size_of::<WNDCLASSEXW>() as u32,
            style: CS_HREDRAW | CS_VREDRAW,
            lpfnWndProc: Some(wnd_proc),
            cbClsExtra: 0,
            cbWndExtra: 0,
            hInstance: hinstance,
            hIcon: hicon,
            hCursor: LoadCursorW(ptr::null_mut(), IDC_ARROW),
            hbrBackground: (COLOR_WINDOW + 1) as HBRUSH,
            lpszMenuName: ptr::null(),
            lpszClassName: class_name.as_ptr(),
            hIconSm: hicon_sm,
        };
        RegisterClassExW(&wc);

        let lang = Lang::detect_system();
        let title_w = to_wide(texts(lang).window_title);
        let style = WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX | WS_CLIPCHILDREN;

        let hwnd = CreateWindowExW(
            0,
            class_name.as_ptr(),
            title_w.as_ptr(),
            style,
            0,
            0,
            520,
            396,
            ptr::null_mut(),
            ptr::null_mut(),
            hinstance,
            ptr::null(),
        );
        if hwnd.is_null() {
            return;
        }

        // Blend native title bar seamlessly with the obsidian canvas on Windows 11 (falls back cleanly on Win10)
        let dark_mode: i32 = 1;
        let _ = DwmSetWindowAttribute(
            hwnd,
            20, // DWMWA_USE_IMMERSIVE_DARK_MODE
            &dark_mode as *const i32 as *const _,
            std::mem::size_of::<i32>() as u32,
        );
        let caption_col: COLORREF = COL_CANVAS;
        let _ = DwmSetWindowAttribute(
            hwnd,
            35, // DWMWA_CAPTION_COLOR
            &caption_col as *const COLORREF as *const _,
            std::mem::size_of::<COLORREF>() as u32,
        );
        let border_col: COLORREF = COL_DIVIDER;
        let _ = DwmSetWindowAttribute(
            hwnd,
            34, // DWMWA_BORDER_COLOR
            &border_col as *const COLORREF as *const _,
            std::mem::size_of::<COLORREF>() as u32,
        );

        let dpi = {
            let d = GetDpiForWindow(hwnd);
            if d == 0 { 96 } else { d }
        };
        let s = |px: i32| (px * dpi as i32 + 48) / 96;

        let client_w = s(520);
        let client_h = s(396);
        let mut adj = RECT {
            left: 0,
            top: 0,
            right: client_w,
            bottom: client_h,
        };
        AdjustWindowRectExForDpi(&mut adj, style, 0, 0, dpi);
        let win_w = adj.right - adj.left;
        let win_h = adj.bottom - adj.top;
        let scr_w = GetSystemMetrics(SM_CXSCREEN);
        let scr_h = GetSystemMetrics(SM_CYSCREEN);
        SetWindowPos(
            hwnd,
            ptr::null_mut(),
            (scr_w - win_w) / 2,
            (scr_h - win_h) / 2,
            win_w,
            win_h,
            SWP_NOZORDER,
        );

        let btn_class = to_wide("BUTTON");
        let pad = s(24);
        let inner_w = client_w - pad * 2;
        let footer_y = client_h - s(64);

        let btn_lang = CreateWindowExW(
            0,
            btn_class.as_ptr(),
            to_wide("RU / en").as_ptr(),
            WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_OWNERDRAW as u32,
            client_w - pad - s(66),
            s(24),
            s(66),
            s(26),
            hwnd,
            ID_BTN_LANG as _,
            hinstance,
            ptr::null(),
        );

        let btn_browse = CreateWindowExW(
            0,
            btn_class.as_ptr(),
            to_wide("...").as_ptr(),
            WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_OWNERDRAW as u32,
            client_w - pad - s(90),
            s(106),
            s(90),
            s(30),
            hwnd,
            ID_BTN_BROWSE as _,
            hinstance,
            ptr::null(),
        );

        let chk_option = CreateWindowExW(
            0,
            btn_class.as_ptr(),
            to_wide("").as_ptr(),
            WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_OWNERDRAW as u32,
            pad,
            footer_y - s(36),
            inner_w,
            s(24),
            hwnd,
            ID_CHK_OPTION as _,
            hinstance,
            ptr::null(),
        );

        let btn_secondary = CreateWindowExW(
            0,
            btn_class.as_ptr(),
            to_wide("").as_ptr(),
            WS_CHILD | WS_TABSTOP | BS_OWNERDRAW as u32,
            pad,
            footer_y + s(14),
            s(138),
            s(36),
            hwnd,
            ID_BTN_SECONDARY as _,
            hinstance,
            ptr::null(),
        );

        let btn_primary = CreateWindowExW(
            0,
            btn_class.as_ptr(),
            to_wide("").as_ptr(),
            WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_OWNERDRAW as u32,
            client_w - pad - s(188),
            footer_y + s(14),
            s(188),
            s(36),
            hwnd,
            ID_BTN_PRIMARY as _,
            hinstance,
            ptr::null(),
        );

        for ctrl in [btn_lang, btn_browse, chk_option, btn_secondary, btn_primary] {
            install_hover_subclass(ctrl);
        }

        let mut app = Box::new(AppState {
            hwnd,
            dpi,
            lang,
            steam_path: detect_steam_path(),
            has_millennium: false,
            has_plugin: false,
            installed_plugin_version: None,
            update_available: false,
            we_installed_millennium: false,
            phase: UiPhase::ReadyInstall,
            progress_pct: 0,
            status_line: String::new(),
            checkbox_checked: false,
            pending_progress: Arc::new(Mutex::new(None)),
            pending_done: Arc::new(Mutex::new(None)),
            btn_lang,
            btn_browse,
            chk_option,
            btn_primary,
            btn_secondary,
            hicon_emblem: if hicon_emblem.is_null() { hicon } else { hicon_emblem },
            font_hero: create_font("Bahnschrift", dpi, 14, FW_SEMIBOLD as i32),
            font_label: create_font("Bahnschrift", dpi, 9, FW_SEMIBOLD as i32),
            font_body: create_font("Bahnschrift", dpi, 9, FW_NORMAL as i32),
            font_btn: create_font("Bahnschrift", dpi, 10, FW_SEMIBOLD as i32),
            font_small: create_font("Bahnschrift", dpi, 9, FW_NORMAL as i32),
            font_mono: create_font("Consolas", dpi, 9, FW_NORMAL as i32),
        });

        app.refresh_detection();
        let raw_ptr = Box::into_raw(app);
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, raw_ptr as isize);
        (*raw_ptr).sync_controls();

        ShowWindow(hwnd, SW_SHOW);

        let mut msg: MSG = std::mem::zeroed();
        while GetMessageW(&mut msg, ptr::null_mut(), 0, 0) > 0 {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }

        let _ = Box::from_raw(raw_ptr);
    }
}
