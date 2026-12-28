use reqwest::{Client, Method, Response};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanvasRateLimit {
    pub remaining: Option<f64>,
    pub request_cost: Option<f64>,
    pub elapsed_ms: u64,
    pub pages_fetched: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RawApiResponse {
    pub status: u16,
    pub ok: bool,
    pub headers: HashMap<String, String>,
    pub data: Value,
    pub rate_limit: CanvasRateLimit,
    pub next_url: Option<String>,
}

#[derive(Clone)]
pub struct CanvasClient {
    http: Client,
    base_url: String,
    token: String,
}

impl CanvasClient {
    pub fn new(base_url: String, token: String) -> Result<Self, String> {
        let http = Client::builder()
            .user_agent("OmarchyCanvas/0.1.0 (Linux; Tauri)")
            .timeout(Duration::from_secs(45))
            .build()
            .map_err(|e| format!("Failed to construct HTTP client: {e}"))?;

        Ok(Self {
            http,
            base_url: base_url.trim_end_matches('/').to_string(),
            token,
        })
    }

    pub fn build_url(&self, path: &str) -> String {
        if path.starts_with("https://") || path.starts_with("http://") {
            return path.to_string();
        }
        let clean = if path.starts_with("/api/") {
            path.to_string()
        } else if path.starts_with('/') {
            format!("/api/v1{path}")
        } else {
            format!("/api/v1/{path}")
        };
        format!("{}{clean}", self.base_url)
    }

    async fn send_once(
        &self,
        method: Method,
        url: &str,
        query: Option<&Vec<(String, String)>>,
        body: Option<&Value>,
    ) -> Result<Response, String> {
        let mut req = self
            .http
            .request(method, url)
            .bearer_auth(&self.token)
            .header("Accept", "application/json");

        if let Some(q) = query {
            if !q.is_empty() {
                req = req.query(q);
            }
        }
        if let Some(b) = body {
            if !b.is_null() {
                req = req.json(b);
            }
        }

        req.send()
            .await
            .map_err(|e| format!("Canvas network error: {e}"))
    }

    /// Executes any Canvas REST API request, optionally following RFC 5988 `Link: rel="next"` pagination.
    pub async fn request(
        &self,
        method_str: &str,
        path: &str,
        query: Option<Vec<(String, String)>>,
        body: Option<Value>,
        paginate: bool,
        max_pages: Option<usize>,
    ) -> Result<RawApiResponse, String> {
        let started = Instant::now();
        let method = Method::from_bytes(method_str.to_uppercase().as_bytes())
            .map_err(|_| format!("Invalid HTTP method: {method_str}"))?;

        let mut current_url = self.build_url(path);
        let mut query_opt = query.unwrap_or_default();
        if method == Method::GET && !query_opt.iter().any(|(k, _)| k == "per_page") {
            query_opt.push(("per_page".into(), "100".into()));
        }

        let limit_pages = max_pages.unwrap_or(25);
        let mut pages_fetched = 0usize;
        let mut accumulated: Vec<Value> = Vec::new();
        let mut last_headers: HashMap<String, String> = HashMap::new();

        loop {
            let q_ref = if pages_fetched == 0 {
                Some(&query_opt)
            } else {
                None
            };
            let resp = self
                .send_once(method.clone(), &current_url, q_ref, body.as_ref())
                .await?;

            let last_status = resp.status().as_u16();
            last_headers.clear();
            for (k, v) in resp.headers() {
                if let Ok(val) = v.to_str() {
                    last_headers.insert(k.as_str().to_lowercase(), val.to_string());
                }
            }

            let last_remaining = last_headers
                .get("x-rate-limit-remaining")
                .and_then(|s| s.parse::<f64>().ok());
            let last_cost = last_headers
                .get("x-request-cost")
                .and_then(|s| s.parse::<f64>().ok());
            let next_link = last_headers.get("link").and_then(|l| parse_next_link(l));

            let text = resp
                .text()
                .await
                .map_err(|e| format!("Failed reading Canvas response: {e}"))?;

            let parsed_value: Value = if text.trim().is_empty() {
                Value::Null
            } else {
                serde_json::from_str(&text).unwrap_or_else(|_| Value::String(text))
            };

            pages_fetched += 1;

            if !(200..300).contains(&last_status) {
                return Ok(RawApiResponse {
                    status: last_status,
                    ok: false,
                    headers: last_headers,
                    data: parsed_value,
                    rate_limit: CanvasRateLimit {
                        remaining: last_remaining,
                        request_cost: last_cost,
                        elapsed_ms: started.elapsed().as_millis() as u64,
                        pages_fetched,
                    },
                    next_url: next_link,
                });
            }

            if paginate && method == Method::GET {
                if let Value::Array(arr) = parsed_value {
                    accumulated.extend(arr);
                    if let Some(ref next) = next_link {
                        if pages_fetched < limit_pages {
                            current_url = next.clone();
                            continue;
                        }
                    }
                    return Ok(RawApiResponse {
                        status: last_status,
                        ok: true,
                        headers: last_headers,
                        data: Value::Array(accumulated),
                        rate_limit: CanvasRateLimit {
                            remaining: last_remaining,
                            request_cost: last_cost,
                            elapsed_ms: started.elapsed().as_millis() as u64,
                            pages_fetched,
                        },
                        next_url: next_link,
                    });
                }
            }

            return Ok(RawApiResponse {
                status: last_status,
                ok: true,
                headers: last_headers,
                data: parsed_value,
                rate_limit: CanvasRateLimit {
                    remaining: last_remaining,
                    request_cost: last_cost,
                    elapsed_ms: started.elapsed().as_millis() as u64,
                    pages_fetched,
                },
                next_url: next_link,
            });
        }
    }

    /// Executes a Canvas GraphQL query against `/api/graphql`.
    pub async fn graphql(&self, query: &str, variables: Option<Value>) -> Result<RawApiResponse, String> {
        let mut payload = serde_json::Map::new();
        payload.insert("query".into(), Value::String(query.to_string()));
        if let Some(vars) = variables {
            if !vars.is_null() {
                payload.insert("variables".into(), vars);
            }
        }
        self.request("POST", "/api/graphql", None, Some(Value::Object(payload)), false, Some(1))
            .await
    }

    /// Implements the official Canvas 3-step file upload protocol:
    /// 1. POST /api/v1/courses/:id/files to reserve an upload slot
    /// 2. Multipart POST to returned `upload_url` with `upload_params` + file bytes
    /// 3. Follow confirmation redirect / parse returned Canvas File JSON
    pub async fn upload_course_file(
        &self,
        course_id: u64,
        file_name: String,
        content_type: String,
        bytes: Vec<u8>,
        parent_folder_path: Option<String>,
    ) -> Result<Value, String> {
        let mut step1_body = serde_json::json!({
            "name": file_name,
            "size": bytes.len(),
            "content_type": content_type,
        });
        if let Some(folder) = parent_folder_path {
            step1_body["parent_folder_path"] = Value::String(folder);
        }

        let step1 = self
            .request(
                "POST",
                &format!("/courses/{course_id}/files"),
                None,
                Some(step1_body),
                false,
                Some(1),
            )
            .await?;

        if !step1.ok {
            return Err(format!("Canvas file upload preflight failed (HTTP {}): {}", step1.status, step1.data));
        }

        let upload_url = step1.data["upload_url"]
            .as_str()
            .ok_or_else(|| "Canvas upload response missing upload_url".to_string())?;
        let mut form = reqwest::multipart::Form::new();
        if let Some(params) = step1.data["upload_params"].as_object() {
            for (k, v) in params {
                let val_str = match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                };
                form = form.text(k.clone(), val_str);
            }
        }
        let part = reqwest::multipart::Part::bytes(bytes)
            .file_name(file_name)
            .mime_str(&content_type)
            .map_err(|e| format!("Invalid MIME type: {e}"))?;
        form = form.part("file", part);

        let upload_resp = self
            .http
            .post(upload_url)
            .multipart(form)
            .send()
            .await
            .map_err(|e| format!("File binary upload failed: {e}"))?;

        if !upload_resp.status().is_success() {
            let status = upload_resp.status();
            let text = upload_resp.text().await.unwrap_or_default();
            return Err(format!("Canvas storage upload failed (HTTP {status}): {text}"));
        }

        upload_resp
            .json::<Value>()
            .await
            .map_err(|e| format!("Failed parsing uploaded Canvas file metadata: {e}"))
    }
}

/// Parses RFC 5988 HTTP `Link` headers returned by Canvas LMS for pagination.
pub fn parse_next_link(header: &str) -> Option<String> {
    for part in header.split(',') {
        let trimmed = part.trim();
        if trimmed.contains("rel=\"next\"") || trimmed.contains("rel=next") {
            let start = trimmed.find('<')?;
            let end = trimmed.find('>')?;
            if end > start + 1 {
                return Some(trimmed[start + 1..end].to_string());
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_canvas_rfc5988_link_header() {
        let header = r#"<https://canvas.edu/api/v1/courses?page=1>; rel="current", <https://canvas.edu/api/v1/courses?page=2&per_page=100>; rel="next", <https://canvas.edu/api/v1/courses?page=5>; rel="last""#;
        assert_eq!(
            parse_next_link(header),
            Some("https://canvas.edu/api/v1/courses?page=2&per_page=100".to_string())
        );

        let last_page = r#"<https://canvas.edu/api/v1/courses?page=5>; rel="current", <https://canvas.edu/api/v1/courses?page=1>; rel="first""#;
        assert_eq!(parse_next_link(last_page), None);
    }

    #[test]
    fn builds_canvas_urls_cleanly() {
        let client = CanvasClient::new("https://school.instructure.com/".into(), "tok".into()).unwrap();
        assert_eq!(client.build_url("/courses"), "https://school.instructure.com/api/v1/courses");
        assert_eq!(client.build_url("/api/graphql"), "https://school.instructure.com/api/graphql");
        assert_eq!(
            client.build_url("https://school.instructure.com/api/v1/courses?page=2"),
            "https://school.instructure.com/api/v1/courses?page=2"
        );
    }
}
