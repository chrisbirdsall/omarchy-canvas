use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanvasProfileStored {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub token: String,
    pub instructor_name: Option<String>,
    pub instructor_email: Option<String>,
    pub created_at: String,
    pub last_verified_at: Option<String>,
}

/// Sanitized profile returned to the frontend so full API tokens stay inside Rust.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanvasProfileView {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub token_preview: String,
    pub instructor_name: Option<String>,
    pub instructor_email: Option<String>,
    pub created_at: String,
    pub last_verified_at: Option<String>,
}

impl From<&CanvasProfileStored> for CanvasProfileView {
    fn from(p: &CanvasProfileStored) -> Self {
        let preview = if p.token.len() > 6 {
            format!("••••{}", &p.token[p.token.len() - 4..])
        } else {
            "••••••".to_string()
        };
        Self {
            id: p.id.clone(),
            name: p.name.clone(),
            base_url: p.base_url.clone(),
            token_preview: preview,
            instructor_name: p.instructor_name.clone(),
            instructor_email: p.instructor_email.clone(),
            created_at: p.created_at.clone(),
            last_verified_at: p.last_verified_at.clone(),
        }
    }
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct ProfilesStore {
    profiles: Vec<CanvasProfileStored>,
}

pub fn normalize_base_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return Err("Canvas domain URL cannot be empty".into());
    }
    let with_scheme = if trimmed.starts_with("https://") || trimmed.starts_with("http://") {
        trimmed.to_string()
    } else {
        format!("https://{trimmed}")
    };
    let parsed = url::Url::parse(&with_scheme).map_err(|e| format!("Invalid Canvas URL: {e}"))?;
    if parsed.scheme() != "https" && parsed.host_str() != Some("localhost") && parsed.host_str() != Some("127.0.0.1") {
        return Err("Canvas LMS requires HTTPS for API token security".into());
    }
    Ok(with_scheme.trim_end_matches('/').to_string())
}

fn config_path() -> Result<PathBuf, String> {
    let base = dirs::config_dir().ok_or_else(|| "Could not resolve XDG config directory".to_string())?;
    let dir = base.join("omarchy-canvas");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {e}"))?;
    Ok(dir.join("profiles.json"))
}

fn load_store() -> Result<ProfilesStore, String> {
    let path = config_path()?;
    if !path.exists() {
        return Ok(ProfilesStore::default());
    }
    let data = fs::read_to_string(&path).map_err(|e| format!("Failed to read profiles: {e}"))?;
    serde_json::from_str(&data).map_err(|e| format!("Failed to parse profiles: {e}"))
}

fn save_store(store: &ProfilesStore) -> Result<(), String> {
    let path = config_path()?;
    let json = serde_json::to_string_pretty(store).map_err(|e| format!("Failed to serialize profiles: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write profiles: {e}"))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

pub fn list_profiles() -> Result<Vec<CanvasProfileView>, String> {
    let store = load_store()?;
    Ok(store.profiles.iter().map(CanvasProfileView::from).collect())
}

pub fn get_profile_by_id(profile_id: &str) -> Result<CanvasProfileStored, String> {
    let store = load_store()?;
    store
        .profiles
        .into_iter()
        .find(|p| p.id == profile_id)
        .ok_or_else(|| format!("Canvas profile '{profile_id}' not found"))
}

pub fn save_profile(
    id: Option<String>,
    name: String,
    base_url: String,
    token: String,
    instructor_name: Option<String>,
    instructor_email: Option<String>,
) -> Result<CanvasProfileView, String> {
    let normalized = normalize_base_url(&base_url)?;
    let trimmed_name = name.trim().to_string();
    if trimmed_name.is_empty() {
        return Err("Profile name is required".into());
    }

    let mut store = load_store()?;
    let now = Utc::now().to_rfc3339();

    if let Some(existing_id) = id {
        if let Some(existing) = store.profiles.iter_mut().find(|p| p.id == existing_id) {
            existing.name = trimmed_name;
            existing.base_url = normalized;
            if !token.trim().is_empty() {
                existing.token = token.trim().to_string();
            }
            if instructor_name.is_some() {
                existing.instructor_name = instructor_name;
            }
            if instructor_email.is_some() {
                existing.instructor_email = instructor_email;
            }
            existing.last_verified_at = Some(now);
            let view = CanvasProfileView::from(&*existing);
            save_store(&store)?;
            return Ok(view);
        }
    }

    if token.trim().is_empty() {
        return Err("Canvas Personal Access Token is required".into());
    }

    let created = CanvasProfileStored {
        id: Uuid::new_v4().to_string(),
        name: trimmed_name,
        base_url: normalized,
        token: token.trim().to_string(),
        instructor_name,
        instructor_email,
        created_at: now.clone(),
        last_verified_at: Some(now),
    };
    let view = CanvasProfileView::from(&created);
    store.profiles.push(created);
    save_store(&store)?;
    Ok(view)
}

pub fn delete_profile(profile_id: &str) -> Result<(), String> {
    let mut store = load_store()?;
    let before = store.profiles.len();
    store.profiles.retain(|p| p.id != profile_id);
    if store.profiles.len() == before {
        return Err(format!("Profile '{profile_id}' not found"));
    }
    save_store(&store)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_canvas_urls() {
        assert_eq!(
            normalize_base_url("canvas.stanford.edu/").unwrap(),
            "https://canvas.stanford.edu"
        );
        assert_eq!(
            normalize_base_url("https://myuni.instructure.com///").unwrap(),
            "https://myuni.instructure.com"
        );
        assert!(normalize_base_url("http://myuni.instructure.com").is_err());
    }
}
