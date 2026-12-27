//! Standalone deployment, Smart Update version detection, and marker-verified removal
//! of `bin/cef/cef.win64/userenv.dll`.

use std::fs;
use std::path::{Path, PathBuf};

pub const STANDALONE_VERSION: &str = "2.0.1";
const LOADER_MARKER: &str = "Steam Roulette Standalone Loader";
const VERSION_PREFIX: &[u8] = b"SR_VER:";

pub fn cef_win64_dir(steam_path: &Path) -> PathBuf {
    steam_path.join("bin").join("cef").join("cef.win64")
}

pub fn loader_dll_path(steam_path: &Path) -> PathBuf {
    cef_win64_dir(steam_path).join("userenv.dll")
}

fn read_dll_bytes(path: &Path) -> Option<Vec<u8>> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() || meta.len() == 0 || meta.len() > 32 * 1024 * 1024 {
        return None;
    }
    fs::read(path).ok()
}

fn has_loader_marker(bytes: &[u8]) -> bool {
    let needle: Vec<u8> = LOADER_MARKER
        .encode_utf16()
        .flat_map(|u| u.to_le_bytes())
        .collect();
    bytes.windows(needle.len()).any(|w| w == needle.as_slice())
}

fn extract_version_tag(bytes: &[u8]) -> Option<String> {
    let pos = bytes
        .windows(VERSION_PREFIX.len())
        .position(|w| w == VERSION_PREFIX)?;
    let start = pos + VERSION_PREFIX.len();
    let tail = &bytes[start..bytes.len().min(start + 32)];
    let end = tail.iter().position(|&b| b == 0)?;
    let ver = std::str::from_utf8(&tail[..end]).ok()?.trim();
    if ver.is_empty() {
        None
    } else {
        Some(ver.to_string())
    }
}

/// Checks whether a file contains our UTF-16LE `"Steam Roulette Standalone Loader"` marker.
pub fn is_our_standalone_loader(path: &Path) -> bool {
    read_dll_bytes(path)
        .map(|b| has_loader_marker(&b))
        .unwrap_or(false)
}

/// Returns `Some(version)` if our loader DLL is installed, or `None` if absent/foreign.
pub fn detect_installed_version(steam_path: &Path) -> Option<String> {
    let bytes = read_dll_bytes(&loader_dll_path(steam_path))?;
    if !has_loader_marker(&bytes) {
        return None;
    }
    Some(extract_version_tag(&bytes).unwrap_or_else(|| "2.0.0-alpha.1".to_string()))
}

pub fn detect_foreign_userenv(steam_path: &Path) -> bool {
    let path = loader_dll_path(steam_path);
    path.is_file() && !is_our_standalone_loader(&path)
}

pub fn install_standalone_loader(steam_path: &Path, dll_bytes: &[u8]) -> Result<PathBuf, String> {
    let cef_dir = cef_win64_dir(steam_path);
    let webhelper = cef_dir.join("steamwebhelper.exe");
    if !webhelper.is_file() {
        return Err(format!(
            "Expected Steam CEF folder not found ({}). Make sure Steam has been launched at least once.",
            cef_dir.display()
        ));
    }

    let dest = loader_dll_path(steam_path);
    if dest.is_file() && !is_our_standalone_loader(&dest) {
        return Err(format!(
            "Another third-party userenv.dll already exists at {}. Refusing to overwrite it.",
            dest.display()
        ));
    }

    crate::config::atomic_write(&dest, dll_bytes)?;
    Ok(dest)
}

pub fn uninstall_standalone_loader(steam_path: &Path) -> Result<(), String> {
    let dest = loader_dll_path(steam_path);
    if dest.is_file() {
        if !is_our_standalone_loader(&dest) {
            return Err(format!(
                "File {} does not belong to Steam Roulette; refusing to delete it.",
                dest.display()
            ));
        }
        fs::remove_file(&dest)
            .map_err(|e| format!("Failed to remove {} (is Steam still running?): {e}", dest.display()))?;
    }

    if let Some(base) = std::env::var_os("LOCALAPPDATA") {
        let log_file = PathBuf::from(base).join("SteamRoulette").join("standalone.log");
        if log_file.is_file() {
            let _ = fs::remove_file(log_file);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_steam(prefix: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("sr_standalone_test_{prefix}_{nanos}"));
        fs::create_dir_all(dir.join("bin").join("cef").join("cef.win64")).unwrap();
        fs::write(
            dir.join("bin").join("cef").join("cef.win64").join("steamwebhelper.exe"),
            b"MZ",
        )
        .unwrap();
        dir
    }

    #[test]
    fn installs_detects_version_and_removes_real_standalone_dll_safely() {
        let dir = temp_steam("real");
        let real_dll: &[u8] = include_bytes!("../../standalone/loader/target/release/userenv.dll");

        assert_eq!(detect_installed_version(&dir), None);
        let dest = install_standalone_loader(&dir, real_dll).unwrap();
        assert!(dest.is_file());
        assert_eq!(
            detect_installed_version(&dir).as_deref(),
            Some(STANDALONE_VERSION)
        );
        assert!(!detect_foreign_userenv(&dir));

        uninstall_standalone_loader(&dir).unwrap();
        assert!(!dest.exists());
        assert_eq!(detect_installed_version(&dir), None);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn detects_older_loader_without_version_tag_as_upgradeable() {
        let dir = temp_steam("legacy_alpha");
        let mut fake_alpha: Vec<u8> = LOADER_MARKER
            .encode_utf16()
            .flat_map(|u| u.to_le_bytes())
            .collect();
        fake_alpha.extend_from_slice(b"\0\0");
        fs::write(loader_dll_path(&dir), &fake_alpha).unwrap();

        assert_eq!(
            detect_installed_version(&dir).as_deref(),
            Some("2.0.0-alpha.1")
        );
        assert!(!detect_foreign_userenv(&dir));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn refuses_to_overwrite_or_delete_foreign_userenv_dll() {
        let dir = temp_steam("foreign");
        let dest = loader_dll_path(&dir);
        fs::write(&dest, b"MZ someone elses dll").unwrap();

        assert!(detect_foreign_userenv(&dir));
        assert_eq!(detect_installed_version(&dir), None);
        assert!(install_standalone_loader(&dir, b"MZ").is_err());
        assert!(uninstall_standalone_loader(&dir).is_err());
        assert!(dest.is_file());

        let _ = fs::remove_dir_all(&dir);
    }
}
