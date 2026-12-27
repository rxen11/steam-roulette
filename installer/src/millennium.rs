use semver::Version;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::collections::BTreeSet;
use std::fs;
use std::io::{Cursor, Read};
use std::os::windows::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::ptr;
use windows_sys::Win32::Security::WinTrust::{
    WinVerifyTrust, WINTRUST_ACTION_GENERIC_VERIFY_V2, WINTRUST_DATA, WINTRUST_DATA_0,
    WINTRUST_FILE_INFO, WTD_CHOICE_FILE, WTD_REVOKE_NONE, WTD_STATEACTION_CLOSE,
    WTD_STATEACTION_VERIFY, WTD_UI_NONE,
};
use zip::ZipArchive;

pub const LAST_VERIFIED_VERSION: &str = "3.10.0";
pub const MILLENNIUM_RELEASES_LATEST_API: &str =
    "https://api.github.com/repos/SteamClientHomebrew/Millennium/releases/latest";
pub const OFFICIAL_DOWNLOAD_PREFIX: &str =
    "https://github.com/SteamClientHomebrew/Millennium/releases/download/";

/// Exact allowlist of files expected inside `millennium-<tag>-windows-x86_64.zip`.
/// If the archive has ANY extra/unexpected file or is missing ANY required file,
/// extraction is aborted before writing to the Steam directory.
pub const EXPECTED_ZIP_FILES: &[&str] = &[
    "wsock32.dll",
    "millennium/lib/millennium.dll",
    "millennium/lib/millennium.hhx64.dll",
    "millennium/bin/millennium.luavm64.exe",
    "millennium/bin/millennium.crashhandler64.exe",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReleaseInfo {
    pub tag_name: String,
    pub zip_filename: String,
    pub zip_url: String,
    pub zip_api_sha256: Option<String>,
    pub sha256_url: String,
}

#[derive(Deserialize)]
struct GhRelease {
    tag_name: String,
    prerelease: bool,
    draft: bool,
    assets: Vec<GhAsset>,
}

#[derive(Deserialize)]
struct GhAsset {
    name: String,
    browser_download_url: String,
    digest: Option<String>,
}

pub fn detect_millennium(steam_path: &Path) -> bool {
    let v3_dll = steam_path.join("millennium").join("lib").join("millennium.dll");
    let v3_wsock = steam_path.join("wsock32.dll");
    if v3_dll.is_file() && v3_wsock.is_file() {
        return true;
    }
    // Also detect legacy <=2.x installs so we never overwrite an existing setup
    steam_path.join("millennium.dll").is_file()
        || steam_path.join("millennium.hhx64.dll").is_file()
}

pub fn detect_steam_roulette(steam_path: &Path) -> bool {
    let star = steam_path
        .join("millennium")
        .join("plugins")
        .join("steam-roulette.star");
    let folder = steam_path
        .join("millennium")
        .join("plugins")
        .join("steam-roulette");
    star.is_file() || folder.is_dir()
}

fn lz4_decompress_block(src: &[u8], expected_len: usize) -> Option<Vec<u8>> {
    if expected_len == 0 || expected_len > 65_536 {
        return None;
    }
    let mut out = Vec::with_capacity(expected_len);
    let mut i = 0usize;
    while i < src.len() {
        let token = *src.get(i)?;
        i += 1;

        let mut lit_len = (token >> 4) as usize;
        if lit_len == 15 {
            loop {
                let b = *src.get(i)? as usize;
                i += 1;
                lit_len = lit_len.checked_add(b)?;
                if b != 255 {
                    break;
                }
            }
        }
        let lit_end = i.checked_add(lit_len)?;
        if lit_end > src.len() || out.len().checked_add(lit_len)? > 65_536 {
            return None;
        }
        out.extend_from_slice(&src[i..lit_end]);
        i = lit_end;

        if i >= src.len() {
            break;
        }

        let d0 = *src.get(i)? as usize;
        let d1 = *src.get(i + 1)? as usize;
        i += 2;
        let dist = d0 | (d1 << 8);
        if dist == 0 || dist > out.len() {
            return None;
        }

        let mut match_len = ((token & 0x0f) as usize) + 4;
        if (token & 0x0f) == 15 {
            loop {
                let b = *src.get(i)? as usize;
                i += 1;
                match_len = match_len.checked_add(b)?;
                if b != 255 {
                    break;
                }
            }
        }
        if out.len().checked_add(match_len)? > 65_536 {
            return None;
        }
        for _ in 0..match_len {
            let b = out[out.len() - dist];
            out.push(b);
        }
    }
    Some(out)
}

fn read_msgpack_str<'a>(buf: &'a [u8], pos: &mut usize) -> Option<&'a str> {
    let b = *buf.get(*pos)?;
    *pos += 1;
    let len = if (0xa0..=0xbf).contains(&b) {
        (b & 0x1f) as usize
    } else if b == 0xd9 {
        let l = *buf.get(*pos)? as usize;
        *pos += 1;
        l
    } else if b == 0xda {
        let hi = *buf.get(*pos)? as usize;
        let lo = *buf.get(*pos + 1)? as usize;
        *pos += 2;
        (hi << 8) | lo
    } else {
        return None;
    };
    let end = pos.checked_add(len)?;
    let slice = buf.get(*pos..end)?;
    *pos = end;
    std::str::from_utf8(slice).ok()
}

fn skip_msgpack_val(buf: &[u8], pos: &mut usize, depth: u8) -> Option<()> {
    if depth > 8 {
        return None;
    }
    let b = *buf.get(*pos)?;
    match b {
        0x00..=0x7f | 0xe0..=0xff | 0xc0 | 0xc2 | 0xc3 => {
            *pos += 1;
            Some(())
        }
        0xa0..=0xbf | 0xd9 | 0xda => read_msgpack_str(buf, pos).map(|_| ()),
        0xcc | 0xd0 => {
            *pos = pos.checked_add(2)?;
            (*pos <= buf.len()).then_some(())
        }
        0xcd | 0xd1 => {
            *pos = pos.checked_add(3)?;
            (*pos <= buf.len()).then_some(())
        }
        0xce | 0xd2 | 0xca => {
            *pos = pos.checked_add(5)?;
            (*pos <= buf.len()).then_some(())
        }
        0xcf | 0xd3 | 0xcb => {
            *pos = pos.checked_add(9)?;
            (*pos <= buf.len()).then_some(())
        }
        0x90..=0x9f => {
            let n = (b & 0x0f) as usize;
            *pos += 1;
            for _ in 0..n {
                skip_msgpack_val(buf, pos, depth + 1)?;
            }
            Some(())
        }
        0x80..=0x8f => {
            let n = (b & 0x0f) as usize;
            *pos += 1;
            for _ in 0..n {
                skip_msgpack_val(buf, pos, depth + 1)?;
                skip_msgpack_val(buf, pos, depth + 1)?;
            }
            Some(())
        }
        _ => None,
    }
}

/// Extracts the `version` field directly from a Starlight `.star` package's metadata section.
pub fn parse_star_plugin_version(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 16 {
        return None;
    }
    let shim_len = u32::from_le_bytes(bytes[0..4].try_into().ok()?) as usize;
    let base = 4usize.checked_add(shim_len)?;
    if bytes.get(base..base + 4)? != b"STAR" {
        return None;
    }
    let sec_count = (*bytes.get(base + 6)? as usize).min(32);

    for i in 0..sec_count {
        let entry_off = base.checked_add(12)?.checked_add(i * 256)?;
        if entry_off.checked_add(32)? > bytes.len() {
            return None;
        }
        let sec_id = bytes[entry_off];
        if sec_id != 0x01 {
            continue;
        }
        let encode_flags = bytes[entry_off + 1];
        let sec_off =
            u64::from_le_bytes(bytes[entry_off + 8..entry_off + 16].try_into().ok()?) as usize;
        let sec_len =
            u64::from_le_bytes(bytes[entry_off + 16..entry_off + 24].try_into().ok()?) as usize;

        let start = base.checked_add(sec_off)?;
        let end = start.checked_add(sec_len)?;
        let raw = bytes.get(start..end)?;

        // 1. Optional XOR pass (bit 6)
        let decoded: Vec<u8> = if (encode_flags & 0x7f) >= 64 {
            raw.iter()
                .enumerate()
                .map(|(j, &b)| b ^ 0x4D ^ (j as u8))
                .collect()
        } else {
            raw.to_vec()
        };

        // 2. Strip interleaved 12-byte parity blocks every 64 bytes
        let mut stripped = Vec::with_capacity(decoded.len());
        let mut pos = 0usize;
        while pos < decoded.len() {
            if decoded.len() - pos < 12 {
                return None;
            }
            let chunk_end = (pos + 64).min(decoded.len() - 12);
            stripped.extend_from_slice(&decoded[pos..chunk_end]);
            pos = chunk_end + 12;
        }

        // 3. Optional LZ4 block decompression (bit 7)
        let meta = if (encode_flags & 0x80) != 0 {
            if stripped.len() < 5 {
                return None;
            }
            let uncomp_len = u32::from_le_bytes(stripped[0..4].try_into().ok()?) as usize;
            lz4_decompress_block(&stripped[4..], uncomp_len)?
        } else {
            stripped
        };

        // 4. Read "version" string from top-level MessagePack map
        let mut mpos = 0usize;
        let hdr = *meta.get(mpos)?;
        mpos += 1;
        let pair_count = if (0x80..=0x8f).contains(&hdr) {
            (hdr & 0x0f) as usize
        } else if hdr == 0xde {
            let hi = *meta.get(mpos)? as usize;
            let lo = *meta.get(mpos + 1)? as usize;
            mpos += 2;
            (hi << 8) | lo
        } else {
            return None;
        };

        for _ in 0..pair_count {
            let key = read_msgpack_str(&meta, &mut mpos)?;
            if key == "version" {
                let ver = read_msgpack_str(&meta, &mut mpos)?;
                let trimmed = ver.trim().trim_start_matches('v');
                if !trimmed.is_empty() {
                    return Some(trimmed.to_string());
                }
                return None;
            }
            skip_msgpack_val(&meta, &mut mpos, 0)?;
        }
        return None;
    }

    None
}

/// Detects the installed Steam Roulette version from `steam-roulette.star`, falling back to saved state.
pub fn detect_installed_plugin_version(
    steam_path: &Path,
    saved: Option<&crate::config::InstallState>,
) -> Option<String> {
    let star_path = steam_path
        .join("millennium")
        .join("plugins")
        .join("steam-roulette.star");
    if let Ok(bytes) = fs::read(&star_path) {
        if let Some(ver) = parse_star_plugin_version(&bytes) {
            return Some(ver);
        }
    }
    saved
        .filter(|s| PathBuf::from(&s.steam_path) == steam_path && !s.plugin_version.trim().is_empty())
        .map(|s| s.plugin_version.trim().trim_start_matches('v').to_string())
}

/// Returns true when the installer bundles a strictly newer semver than the installed plugin.
pub fn is_plugin_update_available(installed: Option<&str>, bundled: &str) -> bool {
    let Some(inst_raw) = installed else {
        return false;
    };
    let Ok(inst_ver) = Version::parse(inst_raw.trim().trim_start_matches('v')) else {
        return false;
    };
    let Ok(bundled_ver) = Version::parse(bundled.trim().trim_start_matches('v')) else {
        return false;
    };
    bundled_ver > inst_ver
}

pub fn parse_latest_release(json_str: &str) -> Result<ReleaseInfo, String> {
    let rel: GhRelease = serde_json::from_str(json_str)
        .map_err(|e| format!("Failed to parse GitHub release JSON: {e}"))?;

    if rel.prerelease || rel.draft {
        return Err(format!(
            "Refusing non-stable Millennium release '{}'",
            rel.tag_name
        ));
    }

    let zip_filename = format!("millennium-{}-windows-x86_64.zip", rel.tag_name);
    let sha_filename = format!("millennium-{}-windows-x86_64.sha256", rel.tag_name);

    let zip_asset = rel
        .assets
        .iter()
        .find(|a| a.name == zip_filename)
        .ok_or_else(|| format!("Release {} is missing expected asset {zip_filename}", rel.tag_name))?;

    let sha_asset = rel
        .assets
        .iter()
        .find(|a| a.name == sha_filename)
        .ok_or_else(|| format!("Release {} is missing expected checksum {sha_filename}", rel.tag_name))?;

    if !zip_asset.browser_download_url.starts_with(OFFICIAL_DOWNLOAD_PREFIX) {
        return Err(format!(
            "Refusing unexpected download host: {}",
            zip_asset.browser_download_url
        ));
    }
    if !sha_asset.browser_download_url.starts_with(OFFICIAL_DOWNLOAD_PREFIX) {
        return Err(format!(
            "Refusing unexpected checksum host: {}",
            sha_asset.browser_download_url
        ));
    }

    let zip_api_sha256 = zip_asset
        .digest
        .as_deref()
        .and_then(|d| d.strip_prefix("sha256:"))
        .map(|h| h.trim().to_ascii_lowercase());

    Ok(ReleaseInfo {
        tag_name: rel.tag_name,
        zip_filename,
        zip_url: zip_asset.browser_download_url.clone(),
        zip_api_sha256,
        sha256_url: sha_asset.browser_download_url.clone(),
    })
}

pub fn parse_sha256_file(text: &str, expected_filename: &str) -> Result<String, String> {
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let mut parts = trimmed.split_whitespace();
        let hex = match parts.next() {
            Some(h) => h.to_ascii_lowercase(),
            None => continue,
        };
        let fname = parts.next().map(|s| s.trim_start_matches('*'));
        let name_ok = fname.map(|f| f == expected_filename).unwrap_or(true);
        if name_ok && hex.len() == 64 && hex.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Ok(hex);
        }
    }
    Err(format!(
        "Could not parse valid SHA-256 hash for {expected_filename}"
    ))
}

pub fn is_newer_than_verified(tag: &str) -> bool {
    let clean = tag.trim().trim_start_matches('v');
    let Ok(latest) = Version::parse(clean) else {
        return true;
    };
    let verified = Version::parse(LAST_VERIFIED_VERSION).expect("valid constant semver");
    latest > verified
}

pub fn compute_sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    let digest = hasher.finalize();
    let mut out = String::with_capacity(64);
    for b in digest {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

pub fn constant_time_eq_hex(a: &str, b: &str) -> bool {
    let ab = a.as_bytes();
    let bb = b.as_bytes();
    if ab.len() != bb.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in ab.iter().zip(bb.iter()) {
        diff |= x.to_ascii_lowercase() ^ y.to_ascii_lowercase();
    }
    diff == 0
}

fn normalize_zip_entry(raw: &str) -> Result<String, String> {
    if raw.contains('\\') || raw.contains(':') || raw.starts_with('/') || raw.contains('\0') {
        return Err(format!("Unsafe path inside archive: '{raw}'"));
    }
    for segment in raw.split('/') {
        if segment == ".." {
            return Err(format!("Path traversal inside archive: '{raw}'"));
        }
    }
    Ok(raw.to_string())
}

/// Strictly validates the Millennium archive manifest BEFORE extracting any byte.
/// Rejects path traversal, symlinks, unexpected extra files, or missing core files.
pub fn validate_zip_manifest(zip_bytes: &[u8]) -> Result<(), String> {
    let mut archive = ZipArchive::new(Cursor::new(zip_bytes))
        .map_err(|e| format!("Archive is corrupted or not a valid ZIP: {e}"))?;

    let expected: BTreeSet<&str> = EXPECTED_ZIP_FILES.iter().copied().collect();
    let mut found_files: BTreeSet<String> = BTreeSet::new();

    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("Failed to read archive entry #{i}: {e}"))?;
        let name = normalize_zip_entry(entry.name())?;

        // Reject symlinks (Unix mode 0o120000)
        if let Some(mode) = entry.unix_mode() {
            if (mode & 0o170000) == 0o120000 {
                return Err(format!("Unexpected symlink inside archive: '{name}'"));
            }
        }

        if entry.is_dir() || name.ends_with('/') {
            // Allow only parent directories of expected files
            let trimmed = name.trim_end_matches('/');
            let valid_dir = matches!(trimmed, "millennium" | "millennium/lib" | "millennium/bin");
            if !valid_dir {
                return Err(format!(
                    "Unexpected folder in Millennium archive: '{name}'. Installation aborted for safety."
                ));
            }
            continue;
        }

        if !expected.contains(name.as_str()) {
            return Err(format!(
                "Unexpected file in Millennium archive: '{name}'. Expected only the official 5 Millennium binaries; installation aborted."
            ));
        }

        if !found_files.insert(name.clone()) {
            return Err(format!("Duplicate file entry in archive: '{name}'"));
        }
    }

    let missing: Vec<&str> = expected
        .iter()
        .copied()
        .filter(|e| !found_files.contains(*e))
        .collect();
    if !missing.is_empty() {
        return Err(format!(
            "Millennium archive is missing required file(s): {}. Installation aborted.",
            missing.join(", ")
        ));
    }

    Ok(())
}

/// Verifies Windows Authenticode signature on a PE binary via `WinVerifyTrust`.
pub fn verify_authenticode_file(path: &Path) -> Result<(), String> {
    let wide_path: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    let mut file_info: WINTRUST_FILE_INFO = unsafe { std::mem::zeroed() };
    file_info.cbStruct = std::mem::size_of::<WINTRUST_FILE_INFO>() as u32;
    file_info.pcwszFilePath = wide_path.as_ptr();

    let mut trust_data: WINTRUST_DATA = unsafe { std::mem::zeroed() };
    trust_data.cbStruct = std::mem::size_of::<WINTRUST_DATA>() as u32;
    trust_data.dwUIChoice = WTD_UI_NONE;
    trust_data.fdwRevocationChecks = WTD_REVOKE_NONE;
    trust_data.dwUnionChoice = WTD_CHOICE_FILE;
    trust_data.Anonymous = WINTRUST_DATA_0 {
        pFile: &mut file_info,
    };
    trust_data.dwStateAction = WTD_STATEACTION_VERIFY;

    let mut action = WINTRUST_ACTION_GENERIC_VERIFY_V2;
    let status = unsafe {
        WinVerifyTrust(
            ptr::null_mut(),
            &mut action,
            &mut trust_data as *mut WINTRUST_DATA as *mut _,
        )
    };

    trust_data.dwStateAction = WTD_STATEACTION_CLOSE;
    unsafe {
        let _ = WinVerifyTrust(
            ptr::null_mut(),
            &mut action,
            &mut trust_data as *mut WINTRUST_DATA as *mut _,
        );
    }

    if status != 0 {
        return Err(format!(
            "Digital signature verification failed for {} (WinVerifyTrust=0x{:08x})",
            path.file_name().unwrap_or_default().to_string_lossy(),
            status as u32
        ));
    }
    Ok(())
}

/// Validates manifest, extracts to an isolated staging directory, verifies Authenticode
/// signature of every extracted Millennium binary, and only then deploys into `steam_path`.
pub fn extract_and_verify_millennium(
    zip_bytes: &[u8],
    steam_path: &Path,
    verify_signatures: bool,
) -> Result<(), String> {
    validate_zip_manifest(zip_bytes)?;

    let stage_dir = std::env::temp_dir().join(format!(
        "steam-roulette-millennium-stage-{}",
        std::process::id()
    ));
    if stage_dir.exists() {
        let _ = fs::remove_dir_all(&stage_dir);
    }
    fs::create_dir_all(&stage_dir)
        .map_err(|e| format!("Failed to create staging directory: {e}"))?;

    let result = (|| -> Result<(), String> {
        let mut archive = ZipArchive::new(Cursor::new(zip_bytes))
            .map_err(|e| format!("Failed to open archive: {e}"))?;

        let mut staged_files: Vec<(String, PathBuf)> = Vec::new();
        for i in 0..archive.len() {
            let mut entry = archive
                .by_index(i)
                .map_err(|e| format!("Archive read error: {e}"))?;
            let rel = entry.name().to_string();
            if entry.is_dir() || rel.ends_with('/') {
                continue;
            }
            let target = stage_dir.join(rel.replace('/', "\\"));
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("Failed to create staging subdir: {e}"))?;
            }
            let mut buf = Vec::with_capacity(entry.size() as usize);
            entry
                .read_to_end(&mut buf)
                .map_err(|e| format!("Failed to decompress {rel}: {e}"))?;
            fs::write(&target, &buf)
                .map_err(|e| format!("Failed to write staged file {rel}: {e}"))?;
            staged_files.push((rel, target));
        }

        if verify_signatures {
            for (_, staged_path) in &staged_files {
                verify_authenticode_file(staged_path)?;
            }
        }

        // All integrity, manifest, and Authenticode checks passed -> copy into Steam
        for (rel, staged_path) in &staged_files {
            let dest = steam_path.join(rel.replace('/', "\\"));
            if let Some(parent) = dest.parent() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("Failed to create Steam subdir {}: {e}", parent.display()))?;
            }
            fs::copy(staged_path, &dest).map_err(|e| {
                format!(
                    "Failed to copy {} to {} (is Steam still running?): {e}",
                    rel,
                    dest.display()
                )
            })?;
        }
        Ok(())
    })();

    let _ = fs::remove_dir_all(&stage_dir);
    result
}

pub fn install_plugin_star(steam_path: &Path, star_bytes: &[u8]) -> Result<PathBuf, String> {
    let plugins_dir = steam_path.join("millennium").join("plugins");
    let logs_dir = steam_path.join("millennium").join("logs");
    fs::create_dir_all(&plugins_dir)
        .map_err(|e| format!("Failed to create plugins folder: {e}"))?;
    let _ = fs::create_dir_all(&logs_dir);

    let dest = plugins_dir.join("steam-roulette.star");
    crate::config::atomic_write(&dest, star_bytes)?;
    Ok(dest)
}

pub fn uninstall_plugin_star(steam_path: &Path) -> Result<(), String> {
    let star = steam_path
        .join("millennium")
        .join("plugins")
        .join("steam-roulette.star");
    if star.exists() {
        fs::remove_file(&star)
            .map_err(|e| format!("Failed to remove {}: {e}", star.display()))?;
    }
    let dir = steam_path
        .join("millennium")
        .join("plugins")
        .join("steam-roulette");
    if dir.is_dir() {
        fs::remove_dir_all(&dir)
            .map_err(|e| format!("Failed to remove {}: {e}", dir.display()))?;
    }
    let log_file = steam_path
        .join("millennium")
        .join("logs")
        .join("steam-roulette_log.log");
    if log_file.is_file() {
        let _ = fs::remove_file(log_file);
    }
    Ok(())
}

/// Exact match to official `SteamClientHomebrew/Installer` (`uninstall_select.cc`):
/// checks for UTF-16LE `"Millennium Webhelper Hook"` before touching `bin/cef/*/version.dll`.
pub fn is_millennium_webhelper_hook(path: &Path) -> bool {
    let Ok(meta) = fs::metadata(path) else {
        return false;
    };
    if !meta.is_file() || meta.len() == 0 || meta.len() > 64 * 1024 * 1024 {
        return false;
    }
    let Ok(bytes) = fs::read(path) else {
        return false;
    };
    let needle: Vec<u8> = "Millennium Webhelper Hook"
        .encode_utf16()
        .flat_map(|u| u.to_le_bytes())
        .collect();
    bytes.windows(needle.len()).any(|w| w == needle.as_slice())
}

/// Removes Millennium v3 files cleanly (matching official `uninstall_select.cc`).
pub fn uninstall_millennium_files(steam_path: &Path) -> Result<(), String> {
    let m_dir = steam_path.join("millennium");

    for file in [
        steam_path.join("wsock32.dll"),
        steam_path.join("millennium-legacy.version.dll"),
    ] {
        if file.exists() {
            fs::remove_file(&file)
                .map_err(|e| format!("Failed to remove {}: {e}", file.display()))?;
        }
    }

    for cef_dir in ["cef.win64", "cef.win7x64"] {
        let hook = steam_path.join("bin").join("cef").join(cef_dir).join("version.dll");
        if is_millennium_webhelper_hook(&hook) {
            fs::remove_file(&hook)
                .map_err(|e| format!("Failed to remove {}: {e}", hook.display()))?;
        }
    }

    for sub in ["lib", "bin", "ext", "logs", "config", "plugins", "themes"] {
        let p = m_dir.join(sub);
        if p.exists() {
            fs::remove_dir_all(&p)
                .map_err(|e| format!("Failed to remove {}: {e}", p.display()))?;
        }
    }

    if m_dir.exists() {
        let _ = fs::remove_dir(&m_dir);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::time::{SystemTime, UNIX_EPOCH};
    use zip::write::SimpleFileOptions;

    fn make_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
        let mut cursor = Cursor::new(Vec::new());
        {
            let mut zw = zip::ZipWriter::new(&mut cursor);
            let opts = SimpleFileOptions::default();
            for (name, data) in entries {
                if name.ends_with('/') {
                    zw.add_directory(*name, opts).unwrap();
                } else {
                    zw.start_file(*name, opts).unwrap();
                    zw.write_all(data).unwrap();
                }
            }
            zw.finish().unwrap();
        }
        cursor.into_inner()
    }

    #[test]
    fn parses_stable_release_and_rejects_prerelease_and_foreign_urls() {
        let valid = r#"{
            "tag_name": "v3.10.0",
            "prerelease": false,
            "draft": false,
            "assets": [
                {
                    "name": "millennium-v3.10.0-windows-x86_64.zip",
                    "browser_download_url": "https://github.com/SteamClientHomebrew/Millennium/releases/download/v3.10.0/millennium-v3.10.0-windows-x86_64.zip",
                    "digest": "sha256:068faaed44de255e493bb842c4db0d3b7d87e9fc373091aa342a04ffba7243ef"
                },
                {
                    "name": "millennium-v3.10.0-windows-x86_64.sha256",
                    "browser_download_url": "https://github.com/SteamClientHomebrew/Millennium/releases/download/v3.10.0/millennium-v3.10.0-windows-x86_64.sha256"
                }
            ]
        }"#;
        let rel = parse_latest_release(valid).unwrap();
        assert_eq!(rel.tag_name, "v3.10.0");
        assert_eq!(
            rel.zip_api_sha256.as_deref(),
            Some("068faaed44de255e493bb842c4db0d3b7d87e9fc373091aa342a04ffba7243ef")
        );

        let beta = valid.replace("\"prerelease\": false", "\"prerelease\": true");
        assert!(parse_latest_release(&beta).is_err());

        let evil = valid.replace(
            "https://github.com/SteamClientHomebrew/Millennium/releases/download/",
            "https://evil.example.com/",
        );
        assert!(parse_latest_release(&evil).is_err());
    }

    #[test]
    fn checks_newer_version_semver() {
        assert!(!is_newer_than_verified("v3.10.0"));
        assert!(!is_newer_than_verified("v3.9.5"));
        assert!(is_newer_than_verified("v3.10.1"));
        assert!(is_newer_than_verified("v4.0.0"));
    }

    #[test]
    fn validates_exact_zip_manifest_and_blocks_unexpected_or_missing_files() {
        let good = make_zip(&[
            ("millennium/", b""),
            ("millennium/bin/", b""),
            ("millennium/lib/", b""),
            ("wsock32.dll", b"a"),
            ("millennium/lib/millennium.dll", b"b"),
            ("millennium/lib/millennium.hhx64.dll", b"c"),
            ("millennium/bin/millennium.luavm64.exe", b"d"),
            ("millennium/bin/millennium.crashhandler64.exe", b"e"),
        ]);
        assert!(validate_zip_manifest(&good).is_ok());

        // Unexpected extra file -> MUST reject
        let extra = make_zip(&[
            ("wsock32.dll", b"a"),
            ("millennium/lib/millennium.dll", b"b"),
            ("millennium/lib/millennium.hhx64.dll", b"c"),
            ("millennium/bin/millennium.luavm64.exe", b"d"),
            ("millennium/bin/millennium.crashhandler64.exe", b"e"),
            ("millennium/bin/surprise.exe", b"evil"),
        ]);
        assert!(validate_zip_manifest(&extra).is_err());

        // Missing file -> MUST reject
        let missing = make_zip(&[
            ("wsock32.dll", b"a"),
            ("millennium/lib/millennium.dll", b"b"),
        ]);
        assert!(validate_zip_manifest(&missing).is_err());

        // Path traversal -> MUST reject
        let traversal = make_zip(&[("../evil.dll", b"x")]);
        assert!(validate_zip_manifest(&traversal).is_err());
    }

    #[test]
    fn verifies_sha256_and_webhelper_utf16_marker() {
        let data = b"steam roulette test payload";
        let hex = compute_sha256_hex(data);
        assert!(constant_time_eq_hex(&hex, &hex.to_uppercase()));
        assert!(!constant_time_eq_hex(&hex, &"0".repeat(64)));

        let parsed = parse_sha256_file(
            &format!("{hex}  millennium-v3.10.0-windows-x86_64.zip\n"),
            "millennium-v3.10.0-windows-x86_64.zip",
        )
        .unwrap();
        assert_eq!(parsed, hex);

        // UTF-16LE hook marker test
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("sr_hook_test_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        let hook = dir.join("version.dll");
        let non_hook = dir.join("other.dll");

        let mut payload = b"MZ\x90\x00header".to_vec();
        for u in "Millennium Webhelper Hook".encode_utf16() {
            payload.extend_from_slice(&u.to_le_bytes());
        }
        fs::write(&hook, &payload).unwrap();
        fs::write(&non_hook, b"MZ regular system dll").unwrap();

        assert!(is_millennium_webhelper_hook(&hook));
        assert!(!is_millennium_webhelper_hook(&non_hook));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn parses_real_bundled_star_version_and_compares_updates() {
        let embedded: &[u8] = include_bytes!("../../plugin/dist/steam-roulette.star");
        let ver = parse_star_plugin_version(embedded)
            .expect("bundled steam-roulette.star metadata should expose semver");
        assert_eq!(ver, crate::config::PLUGIN_VERSION);

        assert!(is_plugin_update_available(Some("1.0.0"), "1.1.0"));
        assert!(is_plugin_update_available(Some("v1.0.0"), "1.1.0"));
        assert!(!is_plugin_update_available(Some("1.1.0"), "1.1.0"));
        assert!(!is_plugin_update_available(Some("1.2.0"), "1.1.0"));
        assert!(!is_plugin_update_available(None, "1.1.0"));
        assert_eq!(parse_star_plugin_version(b"not a star file"), None);
    }

    #[test]
    fn verifies_authenticode_on_real_installed_millennium_if_present() {
        let wsock = Path::new(r"C:\Program Files (x86)\Steam\wsock32.dll");
        let mdll = Path::new(r"C:\Program Files (x86)\Steam\millennium\lib\millennium.dll");
        if wsock.is_file() {
            verify_authenticode_file(wsock)
                .expect("official SignPath-signed wsock32.dll should pass WinVerifyTrust");
        }
        if mdll.is_file() {
            verify_authenticode_file(mdll)
                .expect("official SignPath-signed millennium.dll should pass WinVerifyTrust");
        }
    }
}
