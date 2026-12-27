//! Steam Roulette Standalone Loader (`userenv.dll` proxy for `steamwebhelper.exe`).
//!
//! Architecture:
//! - Transparently forwards all 59 Windows `System32\userenv.dll` exports.
//! - Only activates in the single `steamwebhelper.exe` browser process (ignores `--type=*` children).
//! - Patches a single IAT slot (`cef_browser_host_create_browser`) — zero inline code detours,
//!   zero open TCP/CDP ports, zero extra processes, zero external network requests.
//! - Automatically yields if Millennium already has `steam-roulette.star` loaded so both can coexist.

mod cef;
mod exports;
mod iat;

use std::ffi::c_void;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use windows_sys::Win32::Foundation::{BOOL, HINSTANCE, TRUE};
use windows_sys::Win32::System::Environment::GetCommandLineW;
use windows_sys::Win32::System::LibraryLoader::{
    DisableThreadLibraryCalls, GetModuleFileNameW, GetModuleHandleA,
};
use windows_sys::Win32::System::SystemServices::DLL_PROCESS_ATTACH;

/// UTF-16LE identification marker checked by the uninstaller before removing `userenv.dll`.
#[used]
#[no_mangle]
pub static STEAM_ROULETTE_LOADER_MARKER: [u16; 33] = [
    b'S' as u16, b't' as u16, b'e' as u16, b'a' as u16, b'm' as u16, b' ' as u16,
    b'R' as u16, b'o' as u16, b'u' as u16, b'l' as u16, b'e' as u16, b't' as u16,
    b't' as u16, b'e' as u16, b' ' as u16, b'S' as u16, b't' as u16, b'a' as u16,
    b'n' as u16, b'd' as u16, b'a' as u16, b'l' as u16, b'o' as u16, b'n' as u16,
    b'e' as u16, b' ' as u16, b'L' as u16, b'o' as u16, b'a' as u16, b'd' as u16,
    b'e' as u16, b'r' as u16, 0,
];

/// Embedded ASCII version tag parsed by the installer for Smart Update detection.
#[used]
#[no_mangle]
pub static STEAM_ROULETTE_LOADER_VERSION: [u8; 13] = *b"SR_VER:2.0.1\0";

static YIELD_LOGGED: AtomicBool = AtomicBool::new(false);

fn log_path() -> Option<PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    Some(PathBuf::from(base).join("SteamRoulette").join("standalone.log"))
}

pub fn log_line(msg: &str) {
    let Some(path) = log_path() else { return };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(f, "[steam-roulette] {msg}");
    }
}

unsafe fn current_exe_path() -> Option<PathBuf> {
    let mut buf = [0u16; 520];
    let len = GetModuleFileNameW(std::ptr::null_mut(), buf.as_mut_ptr(), buf.len() as u32) as usize;
    if len == 0 || len >= buf.len() {
        return None;
    }
    Some(PathBuf::from(String::from_utf16_lossy(&buf[..len])))
}

unsafe fn is_steamwebhelper_browser_process() -> bool {
    let Some(exe) = current_exe_path() else {
        return false;
    };
    let exe_name = exe
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if exe_name != "steamwebhelper.exe" {
        return false;
    }

    let cmd_ptr = GetCommandLineW();
    if cmd_ptr.is_null() {
        return false;
    }
    let mut len = 0usize;
    while len < 4096 && *cmd_ptr.add(len) != 0 {
        len += 1;
    }
    let cmd = String::from_utf16_lossy(std::slice::from_raw_parts(cmd_ptr, len));
    // Child processes (renderer, gpu-process, utility, crashpad) always pass `--type=...`
    !cmd.contains("--type=")
}

/// Checks whether Millennium is actively running in this process AND has `steam-roulette.star` installed.
/// If so, our standalone loader yields gracefully so there is never a duplicate button or conflict.
pub unsafe fn should_yield_to_millennium() -> bool {
    let millennium_loaded = !GetModuleHandleA(b"millennium.hhx64.dll\0".as_ptr()).is_null()
        || !GetModuleHandleA(b"millennium.dll\0".as_ptr()).is_null();
    if !millennium_loaded {
        return false;
    }
    let Some(exe) = current_exe_path() else {
        return false;
    };
    // exe is `<Steam>\bin\cef\cef.win64\steamwebhelper.exe` -> Steam root is 3 levels up
    let steam_root = exe
        .parent()
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
        .and_then(|p| p.parent());
    if let Some(root) = steam_root {
        let star = root
            .join("millennium")
            .join("plugins")
            .join("steam-roulette.star");
        if star.is_file() {
            if !YIELD_LOGGED.swap(true, Ordering::AcqRel) {
                log_line("Millennium + steam-roulette.star detected; standalone loader standing by to avoid conflicts.");
            }
            return true;
        }
    }
    false
}

#[no_mangle]
pub unsafe extern "system" fn DllMain(
    hinst: HINSTANCE,
    reason: u32,
    _reserved: *mut c_void,
) -> BOOL {
    if reason == DLL_PROCESS_ATTACH {
        DisableThreadLibraryCalls(hinst);

        // Always initialize real System32\userenv.dll forwarding first for ALL processes
        if !exports::init_real_userenv() {
            return TRUE;
        }

        // Only install our single IAT hook in the main `steamwebhelper.exe` browser process
        if is_steamwebhelper_browser_process() {
            // Reset log on fresh browser launch
            if let Some(p) = log_path() {
                let _ = fs::remove_file(p);
            }
            log_line("Loaded into steamwebhelper.exe browser process (v2.0.1)");

            match iat::patch_main_exe_iat(
                "libcef.dll",
                "cef_browser_host_create_browser",
                cef::hooked_cef_browser_host_create_browser as *const c_void,
            ) {
                Some(orig) => {
                    cef::set_original_create_browser(orig);
                    log_line("IAT hook installed on cef_browser_host_create_browser.");
                }
                None => {
                    log_line("Could not find cef_browser_host_create_browser in steamwebhelper.exe IAT; standing by.");
                }
            }
        }
    }
    TRUE
}
