use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};

pub const PLUGIN_ID: &str = "steam-roulette";
pub const PLUGIN_VERSION: &str = "1.2.1";

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct InstallState {
    pub installed_millennium: bool,
    pub millennium_version: Option<String>,
    pub steam_path: String,
    pub plugin_version: String,
}

pub fn state_file_path() -> Option<PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    Some(PathBuf::from(base).join("SteamRoulette").join("install-state.json"))
}

pub fn load_install_state() -> Option<InstallState> {
    let path = state_file_path()?;
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

pub fn save_install_state(state: &InstallState) -> Result<(), String> {
    let path = state_file_path().ok_or_else(|| "LOCALAPPDATA is not set".to_string())?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create state folder: {e}"))?;
    }
    let body = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize install state: {e}"))?;
    atomic_write(&path, body.as_bytes())
}

pub fn clear_install_state() {
    if let Some(path) = state_file_path() {
        let _ = fs::remove_file(&path);
        if let Some(dir) = path.parent() {
            let _ = fs::remove_dir(dir);
        }
    }
}

pub fn atomic_write(path: &Path, content: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory {}: {e}", parent.display()))?;
    }
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, content)
        .map_err(|e| format!("Failed to write temporary file {}: {e}", tmp.display()))?;

    if path.exists() {
        let _ = fs::remove_file(path);
    }
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Failed to finalize file {}: {e}", path.display())
    })
}

/// Adds `plugin_id` to `plugins.enabledPlugins` inside Millennium's `config.json`
/// while preserving all existing settings and other plugins.
pub fn enable_plugin_in_config(config_path: &Path, plugin_id: &str) -> Result<(), String> {
    let mut root: Value = if config_path.exists() {
        let raw = fs::read_to_string(config_path)
            .map_err(|e| format!("Failed to read {}: {e}", config_path.display()))?;
        serde_json::from_str(&raw)
            .map_err(|e| format!("Invalid JSON in {}: {e}", config_path.display()))?
    } else {
        json!({})
    };

    let obj = root
        .as_object_mut()
        .ok_or_else(|| "Millennium config.json root is not a JSON object".to_string())?;

    let plugins_entry = obj.entry("plugins").or_insert_with(|| json!({}));
    if !plugins_entry.is_object() {
        *plugins_entry = json!({});
    }
    let plugins_obj = plugins_entry.as_object_mut().unwrap();

    let enabled_entry = plugins_obj
        .entry("enabledPlugins")
        .or_insert_with(|| json!([]));
    if !enabled_entry.is_array() {
        *enabled_entry = json!([]);
    }
    let arr = enabled_entry.as_array_mut().unwrap();

    let already = arr.iter().any(|v| v.as_str() == Some(plugin_id));
    if !already {
        arr.push(Value::String(plugin_id.to_string()));
    }

    let serialized = serde_json::to_string_pretty(&root)
        .map_err(|e| format!("Failed to serialize config.json: {e}"))?;
    atomic_write(config_path, format!("{serialized}\n").as_bytes())
}

/// Removes ONLY `plugin_id` from `plugins.enabledPlugins` inside `config.json`.
pub fn disable_plugin_in_config(config_path: &Path, plugin_id: &str) -> Result<(), String> {
    if !config_path.exists() {
        return Ok(());
    }
    let raw = fs::read_to_string(config_path)
        .map_err(|e| format!("Failed to read {}: {e}", config_path.display()))?;
    let mut root: Value = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid JSON in {}: {e}", config_path.display()))?;

    let mut changed = false;
    if let Some(arr) = root
        .get_mut("plugins")
        .and_then(|p| p.get_mut("enabledPlugins"))
        .and_then(|e| e.as_array_mut())
    {
        let before = arr.len();
        arr.retain(|v| v.as_str() != Some(plugin_id));
        changed = arr.len() != before;
    }

    if changed {
        let serialized = serde_json::to_string_pretty(&root)
            .map_err(|e| format!("Failed to serialize config.json: {e}"))?;
        atomic_write(config_path, format!("{serialized}\n").as_bytes())?;
    }
    Ok(())
}

/// Returns true if the user has other Millennium plugins (besides steam-roulette) or custom themes.
pub fn has_other_millennium_addons(steam_path: &Path) -> bool {
    let plugins_dir = steam_path.join("millennium").join("plugins");
    if let Ok(entries) = fs::read_dir(&plugins_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name != "steam-roulette.star" && name != "steam-roulette" {
                return true;
            }
        }
    }

    let themes_dir = steam_path.join("millennium").join("themes");
    if let Ok(entries) = fs::read_dir(&themes_dir) {
        if entries.flatten().next().is_some() {
            return true;
        }
    }

    false
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(prefix: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("sr_cfg_test_{prefix}_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn enables_and_disables_plugin_without_touching_existing_settings() {
        let dir = temp_dir("merge");
        let cfg = dir.join("config.json");
        fs::write(
            &cfg,
            r#"{
  "general": { "injectJavascript": true },
  "plugins": { "enabledPlugins": ["other-plugin"] },
  "themes": { "activeTheme": "metro" }
}"#,
        )
        .unwrap();

        enable_plugin_in_config(&cfg, PLUGIN_ID).unwrap();
        enable_plugin_in_config(&cfg, PLUGIN_ID).unwrap();

        let v: Value = serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(v["general"]["injectJavascript"], json!(true));
        assert_eq!(v["themes"]["activeTheme"], json!("metro"));
        assert_eq!(
            v["plugins"]["enabledPlugins"],
            json!(["other-plugin", "steam-roulette"])
        );

        disable_plugin_in_config(&cfg, PLUGIN_ID).unwrap();
        let v2: Value = serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(v2["plugins"]["enabledPlugins"], json!(["other-plugin"]));
        assert_eq!(v2["themes"]["activeTheme"], json!("metro"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn creates_minimal_config_when_absent() {
        let dir = temp_dir("fresh");
        let cfg = dir.join("millennium").join("config").join("config.json");
        enable_plugin_in_config(&cfg, PLUGIN_ID).unwrap();

        let v: Value = serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(v["plugins"]["enabledPlugins"], json!(["steam-roulette"]));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn detects_other_plugins_and_themes_accurately() {
        let dir = temp_dir("addons");
        let plugins = dir.join("millennium").join("plugins");
        let themes = dir.join("millennium").join("themes");
        fs::create_dir_all(&plugins).unwrap();
        fs::create_dir_all(&themes).unwrap();

        fs::write(plugins.join("steam-roulette.star"), b"star").unwrap();
        assert!(!has_other_millennium_addons(&dir));

        fs::write(plugins.join("someone-else.star"), b"other").unwrap();
        assert!(has_other_millennium_addons(&dir));

        let _ = fs::remove_dir_all(&dir);
    }
}
