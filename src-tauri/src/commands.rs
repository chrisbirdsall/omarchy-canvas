use crate::canvas::client::{CanvasClient, RawApiResponse};
use crate::canvas::endpoints::{
    bulk_publish_items, bulk_shift_dates, BulkOperationResult, BulkPublishItem, BulkShiftItem,
};
use crate::config::profiles::{
    delete_profile, get_profile_by_id, list_profiles, normalize_base_url, save_profile,
    CanvasProfileView,
};
use crate::omarchy::theme::{load_current_omarchy_theme, OmarchyTheme};
use serde_json::Value;

#[tauri::command]
pub fn get_omarchy_theme() -> Option<OmarchyTheme> {
    load_current_omarchy_theme()
}

#[tauri::command]
pub fn list_canvas_profiles() -> Result<Vec<CanvasProfileView>, String> {
    list_profiles()
}

#[tauri::command]
pub async fn test_canvas_connection(base_url: String, token: String) -> Result<Value, String> {
    let normalized = normalize_base_url(&base_url)?;
    let client = CanvasClient::new(normalized, token)?;
    let resp = client
        .request("GET", "/users/self/profile", None, None, false, Some(1))
        .await?;
    if !resp.ok {
        return Err(format!(
            "Canvas authentication failed (HTTP {}): {}",
            resp.status, resp.data
        ));
    }
    Ok(resp.data)
}

#[tauri::command]
pub async fn save_canvas_profile(
    id: Option<String>,
    name: String,
    base_url: String,
    token: String,
) -> Result<CanvasProfileView, String> {
    let normalized = normalize_base_url(&base_url)?;
    let effective_token = if token.trim().is_empty() {
        if let Some(ref existing_id) = id {
            get_profile_by_id(existing_id)?.token
        } else {
            return Err("Canvas Personal Access Token is required".into());
        }
    } else {
        token.trim().to_string()
    };

    // Verify token against Canvas before persisting so bad URLs/tokens fail fast
    let client = CanvasClient::new(normalized.clone(), effective_token.clone())?;
    let verify = client
        .request("GET", "/users/self/profile", None, None, false, Some(1))
        .await?;
    if !verify.ok {
        return Err(format!(
            "Could not verify Canvas token (HTTP {}): check your domain and token",
            verify.status
        ));
    }

    let instructor_name = verify.data["name"].as_str().map(String::from);
    let instructor_email = verify.data["primary_email"]
        .as_str()
        .or_else(|| verify.data["login_id"].as_str())
        .map(String::from);

    save_profile(
        id,
        name,
        normalized,
        effective_token,
        instructor_name,
        instructor_email,
    )
}

#[tauri::command]
pub fn delete_canvas_profile(profile_id: String) -> Result<(), String> {
    delete_profile(&profile_id)
}

#[tauri::command]
pub async fn canvas_api_request(
    profile_id: String,
    method: String,
    path: String,
    query: Option<Vec<(String, String)>>,
    body: Option<Value>,
    paginate: Option<bool>,
    max_pages: Option<usize>,
) -> Result<RawApiResponse, String> {
    let profile = get_profile_by_id(&profile_id)?;
    let client = CanvasClient::new(profile.base_url, profile.token)?;
    client
        .request(
            &method,
            &path,
            query,
            body,
            paginate.unwrap_or(false),
            max_pages,
        )
        .await
}

#[tauri::command]
pub async fn canvas_graphql_request(
    profile_id: String,
    query: String,
    variables: Option<Value>,
) -> Result<RawApiResponse, String> {
    let profile = get_profile_by_id(&profile_id)?;
    let client = CanvasClient::new(profile.base_url, profile.token)?;
    client.graphql(&query, variables).await
}

#[tauri::command]
pub async fn canvas_upload_file(
    profile_id: String,
    course_id: u64,
    file_name: String,
    content_type: String,
    bytes: Vec<u8>,
    parent_folder_path: Option<String>,
) -> Result<Value, String> {
    let profile = get_profile_by_id(&profile_id)?;
    let client = CanvasClient::new(profile.base_url, profile.token)?;
    client
        .upload_course_file(course_id, file_name, content_type, bytes, parent_folder_path)
        .await
}

#[tauri::command]
pub async fn canvas_bulk_shift_dates(
    profile_id: String,
    course_id: u64,
    items: Vec<BulkShiftItem>,
    shift_days: i64,
) -> Result<BulkOperationResult, String> {
    let profile = get_profile_by_id(&profile_id)?;
    let client = CanvasClient::new(profile.base_url, profile.token)?;
    Ok(bulk_shift_dates(&client, course_id, items, shift_days).await)
}

#[tauri::command]
pub async fn canvas_bulk_publish(
    profile_id: String,
    course_id: u64,
    items: Vec<BulkPublishItem>,
) -> Result<BulkOperationResult, String> {
    let profile = get_profile_by_id(&profile_id)?;
    let client = CanvasClient::new(profile.base_url, profile.token)?;
    Ok(bulk_publish_items(&client, course_id, items).await)
}
