import React, { useMemo, useState } from "react";
import { Copy, Play, Search, Terminal } from "lucide-react";
import { useApp } from "../store/AppContext";
import { CANVAS_API_CATALOG, GRAPHQL_TEMPLATES, type ApiEndpointDoc } from "../lib/apiCatalog";
import type { RawApiResponse } from "../types/canvas";

export const ApiExplorerView: React.FC = () => {
  const { workspace, service, activeProfileId, activeProfile, notify } = useApp();

  const [mode, setMode] = useState<"rest" | "graphql">("rest");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [method, setMethod] = useState<"GET" | "POST" | "PUT" | "DELETE">("GET");
  const [path, setPath] = useState(`/courses/${workspace?.course.id ?? 101}/assignments`);
  const [queryText, setQueryText] = useState("include[]=overrides&include[]=needs_grading_count");
  const [bodyText, setBodyText] = useState("");
  const [paginate, setPaginate] = useState(true);

  const [gqlQuery, setGqlQuery] = useState(GRAPHQL_TEMPLATES[0].query);
  const [gqlVars, setGqlVars] = useState(
    JSON.stringify({ courseId: String(workspace?.course.id ?? 101) }, null, 2)
  );

  const [running, setRunning] = useState(false);
  const [response, setResponse] = useState<RawApiResponse | null>(null);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return CANVAS_API_CATALOG;
    return CANVAS_API_CATALOG.filter((e) =>
      `${e.group} ${e.method} ${e.path} ${e.summary}`.toLowerCase().includes(q)
    );
  }, [catalogSearch]);

  const grouped = useMemo(() => {
    const map = new Map<string, ApiEndpointDoc[]>();
    for (const item of filteredCatalog) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [filteredCatalog]);

  const hydratePath = (rawPath: string): string => {
    const cid = String(workspace?.course.id ?? 101);
    const aid = String(workspace?.assignments[0]?.id ?? 301);
    const mid = String(workspace?.modules[0]?.id ?? 201);
    const qid = String(workspace?.quizzes[0]?.id ?? 801);
    const uid = String(workspace?.enrollments[0]?.user_id ?? 1001);
    return rawPath
      .replaceAll(":course_id", cid)
      .replaceAll(":assignment_id", aid)
      .replaceAll(":module_id", mid)
      .replaceAll(":quiz_id", qid)
      .replaceAll(":user_id", uid);
  };

  const selectEndpoint = (ep: ApiEndpointDoc) => {
    setMode("rest");
    setMethod(ep.method);
    setPath(hydratePath(ep.path));
    setQueryText(ep.defaultQuery ? hydratePath(ep.defaultQuery) : "");
    setBodyText(ep.defaultBody ?? "");
  };

  const runRequest = async () => {
    setRunning(true);
    try {
      if (mode === "rest") {
        const queryPairs: [string, string][] = queryText
          .split("&")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((pair) => {
            const idx = pair.indexOf("=");
            if (idx === -1) return [pair, ""] as [string, string];
            return [pair.slice(0, idx), pair.slice(idx + 1)] as [string, string];
          });

        let parsedBody: unknown = undefined;
        if (bodyText.trim() && method !== "GET") {
          parsedBody = JSON.parse(bodyText);
        }

        const res = await service.executeRawRest(activeProfileId, {
          method,
          path,
          query: queryPairs,
          body: parsedBody,
          paginate,
        });
        setResponse(res);
      } else {
        const vars = gqlVars.trim() ? JSON.parse(gqlVars) : undefined;
        const res = await service.executeGraphql(activeProfileId, gqlQuery, vars);
        setResponse(res);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setRunning(false);
    }
  };

  const copyCurl = () => {
    const base = activeProfile?.base_url ?? "https://canvas.university.edu";
    const full = `${base}/api/v1${path.startsWith("/") ? path : `/${path}`}${queryText ? `?${queryText}` : ""}`;
    const cmd =
      mode === "rest"
        ? `curl -X ${method} "${full}" \\\n  -H "Authorization: Bearer $CANVAS_API_TOKEN" \\\n  -H "Content-Type: application/json"${bodyText.trim() && method !== "GET" ? ` \\\n  -d '${bodyText.replace(/\n/g, " ")}'` : ""}`
        : `curl -X POST "${base}/api/graphql" \\\n  -H "Authorization: Bearer $CANVAS_API_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ query: gqlQuery })}'`;
    navigator.clipboard.writeText(cmd);
    notify("Copied curl command to clipboard", "info");
  };

  return (
    <div className="split-pane split-2">
      {/* LEFT: Complete Canvas API Endpoint Catalog */}
      <div className="pane">
        <div className="pane-head" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <div className="row-between">
            <div className="row">
              <Terminal size={14} style={{ color: "var(--om-accent)" }} />
              <strong>Canvas API Catalog</strong>
            </div>
            <span className="badge">{CANVAS_API_CATALOG.length} endpoints</span>
          </div>
          <div style={{ position: "relative" }}>
            <Search size={13} style={{ position: "absolute", left: 9, top: 8, color: "var(--text-muted)" }} />
            <input
              className="input"
              style={{ paddingLeft: 28, fontSize: 12.5 }}
              placeholder="Search endpoints (rubrics, blueprints, LTI...)"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="pane-scroll stack" style={{ gap: 14 }}>
          {grouped.map(([group, eps]) => (
            <div key={group} className="stack" style={{ gap: 4 }}>
              <div className="rail-label" style={{ padding: "0 4px" }}>{group}</div>
              {eps.map((ep) => (
                <button
                  key={ep.id}
                  onClick={() => selectEndpoint(ep)}
                  style={{
                    textAlign: "left",
                    padding: "6px 8px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid transparent",
                    background: path === hydratePath(ep.path) && method === ep.method ? "var(--bg-accent-soft)" : "transparent",
                  }}
                >
                  <div className="row" style={{ gap: 6 }}>
                    <span
                      className={`badge ${
                        ep.method === "GET"
                          ? "badge-green"
                          : ep.method === "POST"
                            ? "badge-accent"
                            : ep.method === "PUT"
                              ? "badge-yellow"
                              : "badge-red"
                      }`}
                      style={{ minWidth: 48, justifyContent: "center", fontSize: 10 }}
                    >
                      {ep.method}
                    </span>
                    <span className="mono" style={{ fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {ep.path}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>{ep.summary}</div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT: Request Builder + Live JSON Inspector */}
      <div className="pane">
        <div className="pane-head">
          <div className="tabs">
            <button className={`tab ${mode === "rest" ? "active" : ""}`} onClick={() => setMode("rest")}>
              REST API v1
            </button>
            <button className={`tab ${mode === "graphql" ? "active" : ""}`} onClick={() => setMode("graphql")}>
              GraphQL (/api/graphql)
            </button>
          </div>
          <div className="row">
            <button className="btn btn-sm" onClick={copyCurl}>
              <Copy size={12} /> Copy curl
            </button>
            <button className="btn btn-sm btn-primary" disabled={running} onClick={runRequest}>
              <Play size={12} /> {running ? "Running..." : "Execute"}
            </button>
          </div>
        </div>

        <div className="pane-scroll stack" style={{ gap: 14 }}>
          {mode === "rest" ? (
            <div className="panel panel-body stack">
              <div className="row">
                <select
                  className="select mono"
                  style={{ width: 104, fontWeight: 600 }}
                  value={method}
                  onChange={(e) => setMethod(e.target.value as typeof method)}
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
                <input
                  className="input mono"
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  placeholder="/courses/101/assignments"
                />
              </div>
              <div className="grid-2">
                <label className="field">
                  <span className="field-label">Query Params</span>
                  <input
                    className="input mono"
                    placeholder="include[]=term&per_page=100"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                  />
                </label>
                <label className="row" style={{ alignSelf: "end", paddingBottom: 6, fontSize: 12.5 }}>
                  <input type="checkbox" checked={paginate} onChange={(e) => setPaginate(e.target.checked)} />
                  <span>Auto-follow Canvas RFC 5988 Link pagination</span>
                </label>
              </div>
              {method !== "GET" && (
                <label className="field">
                  <span className="field-label">JSON Payload</span>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: 110, fontSize: 12 }}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder='{ "assignment": { "published": true } }'
                  />
                </label>
              )}
            </div>
          ) : (
            <div className="panel panel-body stack">
              <div className="row" style={{ flexWrap: "wrap" }}>
                <span className="field-label">Templates:</span>
                {GRAPHQL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    className="btn btn-sm"
                    onClick={() => {
                      setGqlQuery(tpl.query);
                      setGqlVars(JSON.stringify({ courseId: String(workspace?.course.id ?? 101) }, null, 2));
                    }}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
              <div className="grid-2">
                <label className="field">
                  <span className="field-label">GraphQL Query</span>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: 170, fontSize: 12 }}
                    value={gqlQuery}
                    onChange={(e) => setGqlQuery(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Variables (JSON)</span>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: 170, fontSize: 12 }}
                    value={gqlVars}
                    onChange={(e) => setGqlVars(e.target.value)}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="panel">
            <div className="panel-header">
              <div className="row">
                <strong>Response</strong>
                {response && (
                  <>
                    <span className={`badge ${response.ok ? "badge-green" : "badge-red"}`}>
                      HTTP {response.status}
                    </span>
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {response.rate_limit.elapsed_ms} ms · {response.rate_limit.pages_fetched} page(s)
                      {response.rate_limit.remaining !== null ? ` · quota ${response.rate_limit.remaining.toFixed(1)}` : ""}
                    </span>
                  </>
                )}
              </div>
              {response && (
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(response.data, null, 2));
                    notify("Copied JSON response", "info");
                  }}
                >
                  <Copy size={12} /> Copy JSON
                </button>
              )}
            </div>
            <div className="panel-body">
              {response ? (
                <pre className="code-block" style={{ maxHeight: 420 }}>
                  {JSON.stringify(response.data, null, 2)}
                </pre>
              ) : (
                <div className="empty-state" style={{ padding: 28 }}>
                  <p>
                    Pick any endpoint from the catalog or enter any Canvas API path and click <strong>Execute</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
