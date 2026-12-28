use crate::canvas::client::CanvasClient;
use chrono::{DateTime, Duration, Utc};
use futures::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BulkShiftItem {
    pub kind: String, // "assignment" | "quiz" | "discussion"
    pub id: u64,
    pub due_at: Option<String>,
    pub unlock_at: Option<String>,
    pub lock_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BulkPublishItem {
    pub kind: String, // "module" | "assignment" | "page" | "quiz"
    pub id: String,   // numeric ID or page URL slug
    pub published: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BulkOperationResult {
    pub succeeded: usize,
    pub failed: usize,
    pub errors: Vec<String>,
}

pub fn shift_iso_date(iso: &str, shift_days: i64) -> Option<String> {
    let dt = DateTime::parse_from_rfc3339(iso).ok()?;
    let shifted: DateTime<Utc> = dt.with_timezone(&Utc) + Duration::days(shift_days);
    Some(shifted.to_rfc3339())
}

/// Concurrently shifts due_at / unlock_at / lock_at across assignments, quizzes, and discussions.
pub async fn bulk_shift_dates(
    client: &CanvasClient,
    course_id: u64,
    items: Vec<BulkShiftItem>,
    shift_days: i64,
) -> BulkOperationResult {
    let results: Vec<Result<(), String>> = stream::iter(items)
        .map(|item| async move {
            let new_due = item.due_at.as_deref().and_then(|d| shift_iso_date(d, shift_days));
            let new_unlock = item.unlock_at.as_deref().and_then(|d| shift_iso_date(d, shift_days));
            let new_lock = item.lock_at.as_deref().and_then(|d| shift_iso_date(d, shift_days));

            let (path, payload) = match item.kind.as_str() {
                "quiz" => {
                    let mut obj = serde_json::Map::new();
                    if let Some(d) = new_due { obj.insert("due_at".into(), Value::String(d)); }
                    if let Some(u) = new_unlock { obj.insert("unlock_at".into(), Value::String(u)); }
                    if let Some(l) = new_lock { obj.insert("lock_at".into(), Value::String(l)); }
                    (format!("/courses/{course_id}/quizzes/{}", item.id), json!({ "quiz": obj }))
                }
                "discussion" => {
                    let mut obj = serde_json::Map::new();
                    if let Some(u) = new_unlock { obj.insert("delayed_post_at".into(), Value::String(u)); }
                    if let Some(l) = new_lock { obj.insert("lock_at".into(), Value::String(l)); }
                    (format!("/courses/{course_id}/discussion_topics/{}", item.id), Value::Object(obj))
                }
                _ => {
                    let mut obj = serde_json::Map::new();
                    if let Some(d) = new_due { obj.insert("due_at".into(), Value::String(d)); }
                    if let Some(u) = new_unlock { obj.insert("unlock_at".into(), Value::String(u)); }
                    if let Some(l) = new_lock { obj.insert("lock_at".into(), Value::String(l)); }
                    (format!("/courses/{course_id}/assignments/{}", item.id), json!({ "assignment": obj }))
                }
            };

            let resp = client.request("PUT", &path, None, Some(payload), false, Some(1)).await?;
            if resp.ok {
                Ok(())
            } else {
                Err(format!("{} #{}: HTTP {}", item.kind, item.id, resp.status))
            }
        })
        .buffer_unordered(6)
        .collect()
        .await;

    aggregate_results(results)
}

/// Concurrently publishes or unpublishes modules, assignments, pages, and quizzes.
pub async fn bulk_publish_items(
    client: &CanvasClient,
    course_id: u64,
    items: Vec<BulkPublishItem>,
) -> BulkOperationResult {
    let results: Vec<Result<(), String>> = stream::iter(items)
        .map(|item| async move {
            let (path, payload) = match item.kind.as_str() {
                "module" => (
                    format!("/courses/{course_id}/modules/{}", item.id),
                    json!({ "module": { "published": item.published } }),
                ),
                "page" => (
                    format!("/courses/{course_id}/pages/{}", item.id),
                    json!({ "wiki_page": { "published": item.published } }),
                ),
                "quiz" => (
                    format!("/courses/{course_id}/quizzes/{}", item.id),
                    json!({ "quiz": { "published": item.published } }),
                ),
                _ => (
                    format!("/courses/{course_id}/assignments/{}", item.id),
                    json!({ "assignment": { "published": item.published } }),
                ),
            };
            let resp = client.request("PUT", &path, None, Some(payload), false, Some(1)).await?;
            if resp.ok {
                Ok(())
            } else {
                Err(format!("{} {}: HTTP {}", item.kind, item.id, resp.status))
            }
        })
        .buffer_unordered(6)
        .collect()
        .await;

    aggregate_results(results)
}

fn aggregate_results(results: Vec<Result<(), String>>) -> BulkOperationResult {
    let mut succeeded = 0;
    let mut errors = Vec::new();
    for r in results {
        match r {
            Ok(()) => succeeded += 1,
            Err(e) => errors.push(e),
        }
    }
    BulkOperationResult {
        succeeded,
        failed: errors.len(),
        errors,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shifts_rfc3339_dates_accurately() {
        let shifted = shift_iso_date("2026-01-19T23:59:00Z", 112).unwrap();
        assert!(shifted.starts_with("2026-05-11T23:59:00"));
    }
}
