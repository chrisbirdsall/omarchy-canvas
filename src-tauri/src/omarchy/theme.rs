use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct OmarchyTheme {
    pub name: String,
    pub source: String,
    pub is_light: bool,
    pub background: String,
    pub foreground: String,
    pub accent: String,
    pub cursor: String,
    pub selection_background: String,
    pub selection_foreground: String,
    pub color0: String,
    pub color1: String,
    pub color2: String,
    pub color3: String,
    pub color4: String,
    pub color5: String,
    pub color6: String,
    pub color7: String,
    pub color8: String,
    pub color9: String,
    pub color10: String,
    pub color11: String,
    pub color12: String,
    pub color13: String,
    pub color14: String,
    pub color15: String,
}

impl Default for OmarchyTheme {
    fn default() -> Self {
        // Default Tokyo Night palette matching Omarchy's flagship theme
        Self {
            name: "Tokyo Night".to_string(),
            source: "builtin".to_string(),
            is_light: false,
            background: "#1a1b26".to_string(),
            foreground: "#c0caf5".to_string(),
            accent: "#7aa2f7".to_string(),
            cursor: "#c0caf5".to_string(),
            selection_background: "#33467c".to_string(),
            selection_foreground: "#c0caf5".to_string(),
            color0: "#15161e".to_string(),
            color1: "#f7768e".to_string(),
            color2: "#9ece6a".to_string(),
            color3: "#e0af68".to_string(),
            color4: "#7aa2f7".to_string(),
            color5: "#bb9af7".to_string(),
            color6: "#7dcfff".to_string(),
            color7: "#a9b1d6".to_string(),
            color8: "#414868".to_string(),
            color9: "#f7768e".to_string(),
            color10: "#9ece6a".to_string(),
            color11: "#e0af68".to_string(),
            color12: "#7aa2f7".to_string(),
            color13: "#bb9af7".to_string(),
            color14: "#7dcfff".to_string(),
            color15: "#c0caf5".to_string(),
        }
    }
}

fn omarchy_current_theme_dir() -> Option<PathBuf> {
    let home = dirs::home_dir()?;
    let candidates = [
        home.join(".config/omarchy/current/theme"),
        home.join(".local/state/omarchy/current/theme"),
    ];
    for c in &candidates {
        if c.exists() {
            return Some(c.clone());
        }
    }
    Some(candidates[0].clone())
}

fn read_theme_name(theme_dir: &Path) -> String {
    if let Some(home) = dirs::home_dir() {
        let state_name = home.join(".local/state/omarchy/current/theme.name");
        if let Ok(content) = fs::read_to_string(state_name) {
            let trimmed = content.trim();
            if !trimmed.is_empty() {
                return prettify_theme_name(trimmed);
            }
        }
    }
    if let Ok(canonical) = fs::canonicalize(theme_dir) {
        if let Some(name) = canonical.file_name().and_then(|n| n.to_str()) {
            if name != "theme" {
                return prettify_theme_name(name);
            }
        }
    }
    "Omarchy Active".to_string()
}

fn prettify_theme_name(raw: &str) -> String {
    raw.split(['-', '_'])
        .filter(|s| !s.is_empty())
        .map(|word| {
            let mut chars = word.chars();
            match chars.next() {
                None => String::new(),
                Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn hex_luminance(hex: &str) -> f64 {
    let clean = hex.trim().trim_start_matches('#');
    if clean.len() != 6 {
        return 0.0;
    }
    let r = u8::from_str_radix(&clean[0..2], 16).unwrap_or(0) as f64 / 255.0;
    let g = u8::from_str_radix(&clean[2..4], 16).unwrap_or(0) as f64 / 255.0;
    let b = u8::from_str_radix(&clean[4..6], 16).unwrap_or(0) as f64 / 255.0;
    0.2126 * r + 0.7152 * g + 0.0722 * b
}

/// Parses an Omarchy `colors.toml` string into an `OmarchyTheme`.
pub fn parse_colors_toml(toml_str: &str, name: String, has_light_marker: bool) -> Result<OmarchyTheme, String> {
    let parsed: HashMap<String, toml::Value> =
        toml::from_str(toml_str).map_err(|e| format!("Failed to parse colors.toml: {e}"))?;

    let get = |key: &str, fallback: &str| -> String {
        parsed
            .get(key)
            .and_then(|v| v.as_str())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| fallback.to_string())
    };

    let def = OmarchyTheme::default();
    let background = get("background", &def.background);
    let foreground = get("foreground", &def.foreground);
    let accent = get("accent", &get("color4", &def.accent));
    let is_light = has_light_marker || hex_luminance(&background) > 0.55;

    Ok(OmarchyTheme {
        name,
        source: "omarchy".to_string(),
        is_light,
        background,
        foreground,
        accent,
        cursor: get("cursor", &def.cursor),
        selection_background: get("selection_background", &def.selection_background),
        selection_foreground: get("selection_foreground", &def.selection_foreground),
        color0: get("color0", &def.color0),
        color1: get("color1", &def.color1),
        color2: get("color2", &def.color2),
        color3: get("color3", &def.color3),
        color4: get("color4", &def.color4),
        color5: get("color5", &def.color5),
        color6: get("color6", &def.color6),
        color7: get("color7", &def.color7),
        color8: get("color8", &def.color8),
        color9: get("color9", &def.color9),
        color10: get("color10", &def.color10),
        color11: get("color11", &def.color11),
        color12: get("color12", &def.color12),
        color13: get("color13", &def.color13),
        color14: get("color14", &def.color14),
        color15: get("color15", &def.color15),
    })
}

/// Reads the currently active Omarchy desktop theme from `~/.config/omarchy/current/theme/colors.toml`.
pub fn load_current_omarchy_theme() -> Option<OmarchyTheme> {
    let theme_dir = omarchy_current_theme_dir()?;
    let colors_path = theme_dir.join("colors.toml");
    let content = fs::read_to_string(&colors_path).ok()?;
    let has_light_marker = theme_dir.join("light.mode").exists();
    let name = read_theme_name(&theme_dir);
    parse_colors_toml(&content, name, has_light_marker).ok()
}

/// Spawns a background filesystem watcher that emits `omarchy-theme-changed` whenever
/// the user switches themes in Omarchy (`Super + Ctrl + Shift + Space`).
pub fn spawn_theme_watcher(app: AppHandle) {
    let Some(home) = dirs::home_dir() else {
        return;
    };

    let watch_dirs = [
        home.join(".config/omarchy/current"),
        home.join(".local/state/omarchy/current"),
    ];

    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel::<notify::Result<Event>>();
        let Ok(mut watcher) = RecommendedWatcher::new(tx, Config::default()) else {
            return;
        };

        let mut watching_any = false;
        for dir in &watch_dirs {
            if dir.exists() && watcher.watch(dir, RecursiveMode::Recursive).is_ok() {
                watching_any = true;
            }
        }
        if !watching_any {
            return;
        }

        let mut last_theme = load_current_omarchy_theme();

        while let Ok(res) = rx.recv() {
            if res.is_ok() {
                // Small debounce so symlink swap + colors.toml write completes
                std::thread::sleep(std::time::Duration::from_millis(120));
                if let Some(next_theme) = load_current_omarchy_theme() {
                    if last_theme.as_ref() != Some(&next_theme) {
                        last_theme = Some(next_theme.clone());
                        let _ = app.emit("omarchy-theme-changed", next_theme);
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_omarchy_colors_toml_dark_and_light() {
        let dark_toml = r##"
accent = "#7aa2f7"
background = "#1a1b26"
foreground = "#c0caf5"
color0 = "#15161e"
color1 = "#f7768e"
color2 = "#9ece6a"
color3 = "#e0af68"
color4 = "#7aa2f7"
"##;
        let theme = parse_colors_toml(dark_toml, "Tokyo Night".into(), false).unwrap();
        assert!(!theme.is_light);
        assert_eq!(theme.accent, "#7aa2f7");
        assert_eq!(theme.color1, "#f7768e");

        let light_toml = r##"
accent = "#205ea6"
background = "#fffcf0"
foreground = "#100f0f"
"##;
        let light = parse_colors_toml(light_toml, "Flexoki Light".into(), false).unwrap();
        assert!(light.is_light);
        assert_eq!(light.background, "#fffcf0");
    }

    #[test]
    fn prettifies_theme_slugs() {
        assert_eq!(prettify_theme_name("tokyo-night"), "Tokyo Night");
        assert_eq!(prettify_theme_name("catppuccin_mocha"), "Catppuccin Mocha");
    }
}
