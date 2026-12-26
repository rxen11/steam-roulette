use std::ffi::OsString;
use std::fs;
use std::os::windows::ffi::{OsStrExt, OsStringExt};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::ptr;
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::Win32::Foundation::{CloseHandle, HWND, INVALID_HANDLE_VALUE, MAX_PATH};
use windows_sys::Win32::System::Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED};
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows_sys::Win32::System::Registry::{
    RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ, REG_SZ,
};
use windows_sys::Win32::System::Threading::{
    OpenProcess, TerminateProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE, PROCESS_TERMINATE,
};
use windows_sys::Win32::UI::Shell::{
    SHBrowseForFolderW, SHGetPathFromIDListW, ShellExecuteW, BIF_NEWDIALOGSTYLE, BIF_RETURNONLYFSDIRS,
    BROWSEINFOW,
};
use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

pub fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

pub fn is_valid_steam_dir(path: &Path) -> bool {
    path.join("steam.exe").is_file()
}

pub fn detect_steam_path() -> Option<PathBuf> {
    if let Some(reg_path) = read_registry_steam_path() {
        if is_valid_steam_dir(&reg_path) {
            return Some(canonical_display_path(&reg_path));
        }
    }
    for fallback in [
        r"C:\Program Files (x86)\Steam",
        r"C:\Program Files\Steam",
        r"D:\Steam",
    ] {
        let p = PathBuf::from(fallback);
        if is_valid_steam_dir(&p) {
            return Some(canonical_display_path(&p));
        }
    }
    None
}

fn canonical_display_path(p: &Path) -> PathBuf {
    match fs::canonicalize(p) {
        Ok(canon) => {
            let s = canon.to_string_lossy();
            if let Some(stripped) = s.strip_prefix(r"\\?\") {
                PathBuf::from(stripped)
            } else {
                canon
            }
        }
        Err(_) => p.to_path_buf(),
    }
}

fn read_registry_steam_path() -> Option<PathBuf> {
    let subkey = to_wide(r"Software\Valve\Steam");
    let value_name = to_wide("SteamPath");
    let mut hkey: HKEY = ptr::null_mut();

    let res = unsafe { RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_READ, &mut hkey) };
    if res != 0 {
        return None;
    }

    let mut reg_type: u32 = 0;
    let mut buf = vec![0u16; 512];
    let mut byte_len: u32 = (buf.len() * 2) as u32;

    let qres = unsafe {
        RegQueryValueExW(
            hkey,
            value_name.as_ptr(),
            ptr::null(),
            &mut reg_type,
            buf.as_mut_ptr() as *mut u8,
            &mut byte_len,
        )
    };
    unsafe {
        RegCloseKey(hkey);
    }

    if qres != 0 || reg_type != REG_SZ || byte_len < 2 {
        return None;
    }

    let u16_len = (byte_len as usize) / 2;
    let trimmed = buf[..u16_len]
        .iter()
        .copied()
        .take_while(|&c| c != 0)
        .collect::<Vec<u16>>();
    let s = OsString::from_wide(&trimmed).to_string_lossy().replace('/', "\\");
    if s.is_empty() {
        None
    } else {
        Some(PathBuf::from(s))
    }
}

/// Checks whether the current process can create and remove a file inside `steam_path`
/// without requesting Administrator privileges.
pub fn probe_write_access(steam_path: &Path) -> bool {
    let probe = steam_path.join(".steam_roulette_write_test.tmp");
    match fs::write(&probe, b"ok") {
        Ok(()) => {
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

/// Relaunches the current executable with UAC elevation (`runas`).
/// Called ONLY after probing write access fails AND the user explicitly confirms.
pub fn relaunch_elevated() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| format!("current_exe failed: {e}"))?;
    let exe_w: Vec<u16> = exe.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
    let verb_w = to_wide("runas");

    let h = unsafe {
        ShellExecuteW(
            ptr::null_mut(),
            verb_w.as_ptr(),
            exe_w.as_ptr(),
            ptr::null(),
            ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    if (h as isize) <= 32 {
        return Err("Elevation was declined or failed.".to_string());
    }
    Ok(())
}

pub fn pick_folder_dialog(owner: HWND, title: &str) -> Option<PathBuf> {
    unsafe {
        let _ = CoInitializeEx(ptr::null(), COINIT_APARTMENTTHREADED as u32);
        let title_w = to_wide(title);
        let mut display_buf = vec![0u16; MAX_PATH as usize];
        let mut bi: BROWSEINFOW = std::mem::zeroed();
        bi.hwndOwner = owner;
        bi.pszDisplayName = display_buf.as_mut_ptr();
        bi.lpszTitle = title_w.as_ptr();
        bi.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;

        let pidl = SHBrowseForFolderW(&mut bi);
        let result = if !pidl.is_null() {
            let mut path_buf = vec![0u16; MAX_PATH as usize * 2];
            let ok = SHGetPathFromIDListW(pidl, path_buf.as_mut_ptr());
            CoTaskMemFree(pidl as *const _);
            if ok != 0 {
                let slice: Vec<u16> = path_buf.into_iter().take_while(|&c| c != 0).collect();
                Some(PathBuf::from(OsString::from_wide(&slice)))
            } else {
                None
            }
        } else {
            None
        };
        CoUninitialize();
        result
    }
}

fn find_steam_pids() -> Vec<u32> {
    let mut pids = Vec::new();
    let snap = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) };
    if snap == INVALID_HANDLE_VALUE {
        return pids;
    }

    let mut entry: PROCESSENTRY32W = unsafe { std::mem::zeroed() };
    entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

    if unsafe { Process32FirstW(snap, &mut entry) } != 0 {
        loop {
            let name_u16: Vec<u16> = entry
                .szExeFile
                .iter()
                .copied()
                .take_while(|&c| c != 0)
                .collect();
            let name = String::from_utf16_lossy(&name_u16).to_lowercase();
            if name == "steam.exe" || name == "steamwebhelper.exe" {
                pids.push(entry.th32ProcessID);
            }
            if unsafe { Process32NextW(snap, &mut entry) } == 0 {
                break;
            }
        }
    }

    unsafe {
        CloseHandle(snap);
    }
    pids
}

pub fn is_steam_running() -> bool {
    !find_steam_pids().is_empty()
}

/// Attempts graceful `steam.exe -shutdown` and waits up to `timeout` for all Steam processes to exit.
pub fn graceful_shutdown_steam(steam_path: &Path, timeout: Duration) -> bool {
    let exe = steam_path.join("steam.exe");
    if exe.is_file() {
        let _ = Command::new(&exe).arg("-shutdown").spawn();
    }
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        if !is_steam_running() {
            // Brief settle time for Windows to release file locks on DLLs
            thread::sleep(Duration::from_millis(400));
            return true;
        }
        thread::sleep(Duration::from_millis(250));
    }
    !is_steam_running()
}

/// Force-terminates `steam.exe` and `steamwebhelper.exe` ONLY after explicit user confirmation.
pub fn force_close_steam() -> bool {
    let pids = find_steam_pids();
    for pid in pids {
        unsafe {
            let h = OpenProcess(PROCESS_TERMINATE | PROCESS_SYNCHRONIZE, 0, pid);
            if !h.is_null() {
                let _ = TerminateProcess(h, 0);
                let _ = WaitForSingleObject(h, 5000);
                CloseHandle(h);
            }
        }
    }
    thread::sleep(Duration::from_millis(400));
    !is_steam_running()
}

pub fn launch_steam(steam_path: &Path) -> Result<(), String> {
    let exe = steam_path.join("steam.exe");
    if !exe.is_file() {
        return Err(format!("steam.exe not found at {}", exe.display()));
    }
    Command::new(&exe)
        .current_dir(steam_path)
        .spawn()
        .map_err(|e| format!("Failed to start Steam: {e}"))?;
    Ok(())
}
