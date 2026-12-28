import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckSquare,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  Plus,
} from "lucide-react";
import { useApp } from "../store/AppContext";

type BulkTab = "dates" | "publish" | "overrides" | "migrations";

function previewShift(iso: string | null | undefined, days: number): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export const BulkToolsView: React.FC = () => {
  const { workspace, courses, service, activeProfileId, refreshWorkspace, notify } = useApp();
  const [tab, setTab] = useState<BulkTab>("dates");

  // Date shifter state
  const [shiftDays, setShiftDays] = useState<number>(14);
  const [oldStart, setOldStart] = useState("2026-09-01");
  const [newStart, setNewStart] = useState("2027-01-19");
  const [selectedShiftIds, setSelectedShiftIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  // Batch publish state
  const [selectedPubKeys, setSelectedPubKeys] = useState<Record<string, boolean>>({});

  // Override builder state
  const [overrideAssignId, setOverrideAssignId] = useState<string>("");
  const [overrideTargetType, setOverrideTargetType] = useState<"section" | "student">("section");
  const [overrideTargetId, setOverrideTargetId] = useState<string>("");
  const [overrideDue, setOverrideDue] = useState("2026-10-20T23:59");
  const [overrideTitle, setOverrideTitle] = useState("");

  // Course migration state
  const [sourceCourseId, setSourceCourseId] = useState<string>(String(courses[0]?.id ?? ""));
  const [migShift, setMigShift] = useState(true);

  const shiftableItems = useMemo(() => {
    if (!workspace) return [];
    return [
      ...workspace.assignments.map((a) => ({
        key: `assignment:${a.id}`,
        kind: "assignment" as const,
        id: a.id,
        name: a.name,
        due_at: a.due_at,
        unlock_at: a.unlock_at,
        lock_at: a.lock_at,
      })),
      ...workspace.quizzes.map((q) => ({
        key: `quiz:${q.id}`,
        kind: "quiz" as const,
        id: q.id,
        name: q.title,
        due_at: q.due_at,
        unlock_at: q.unlock_at,
        lock_at: q.lock_at,
      })),
    ];
  }, [workspace]);

  const publishableItems = useMemo(() => {
    if (!workspace) return [];
    return [
      ...workspace.modules.map((m) => ({ key: `module:${m.id}`, kind: "module", id: String(m.id), name: m.name, published: m.published })),
      ...workspace.assignments.map((a) => ({ key: `assignment:${a.id}`, kind: "assignment", id: String(a.id), name: a.name, published: a.published })),
      ...workspace.pages.map((p) => ({ key: `page:${p.url}`, kind: "page", id: p.url, name: p.title, published: p.published })),
      ...workspace.quizzes.map((q) => ({ key: `quiz:${q.id}`, kind: "quiz", id: String(q.id), name: q.title, published: q.published })),
    ];
  }, [workspace]);

  if (!workspace) {
    return <div className="view-scroll"><div className="empty-state">No course loaded.</div></div>;
  }

  const calcDeltaFromTerms = () => {
    const a = new Date(oldStart).getTime();
    const b = new Date(newStart).getTime();
    if (!Number.isNaN(a) && !Number.isNaN(b)) {
      const diff = Math.round((b - a) / (1000 * 60 * 60 * 24));
      setShiftDays(diff);
      notify(`Calculated semester offset: ${diff >= 0 ? `+${diff}` : diff} days`, "info");
    }
  };

  const runDateShift = async () => {
    const targets = shiftableItems.filter((it) => selectedShiftIds[it.key] ?? true);
    if (targets.length === 0) return;
    setBusy(true);
    try {
      const res = await service.bulkShiftDates(
        activeProfileId,
        workspace.course.id,
        targets.map((t) => ({
          kind: t.kind,
          id: t.id,
          due_at: t.due_at,
          unlock_at: t.unlock_at,
          lock_at: t.lock_at,
        })),
        shiftDays
      );
      await refreshWorkspace();
      notify(
        `Shifted ${res.succeeded} item(s) by ${shiftDays >= 0 ? `+${shiftDays}` : shiftDays} days${res.failed ? ` (${res.failed} failed)` : ""}`,
        res.failed ? "error" : "success"
      );
    } finally {
      setBusy(false);
    }
  };

  const runBatchPublish = async (published: boolean) => {
    const targets = publishableItems.filter((it) => selectedPubKeys[it.key]);
    if (targets.length === 0) {
      notify("Select one or more items first", "info");
      return;
    }
    setBusy(true);
    try {
      const res = await service.bulkPublish(
        activeProfileId,
        workspace.course.id,
        targets.map((t) => ({ kind: t.kind, id: t.id, published }))
      );
      await refreshWorkspace();
      notify(
        `${published ? "Published" : "Unpublished"} ${res.succeeded} item(s) concurrently`,
        res.failed ? "error" : "success"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    const aid = Number(overrideAssignId || workspace.assignments[0]?.id);
    if (!aid) return;
    const targetId = Number(
      overrideTargetId ||
        (overrideTargetType === "section" ? workspace.sections[0]?.id : workspace.enrollments[0]?.user_id)
    );
    const autoTitle =
      overrideTitle.trim() ||
      (overrideTargetType === "section"
        ? workspace.sections.find((s) => s.id === targetId)?.name ?? "Section Override"
        : `Extension — ${workspace.enrollments.find((e) => e.user_id === targetId)?.user.name ?? "Student"}`);

    await service.createAssignmentOverride(activeProfileId, workspace.course.id, aid, {
      title: autoTitle,
      course_section_id: overrideTargetType === "section" ? targetId : undefined,
      student_ids: overrideTargetType === "student" ? [targetId] : undefined,
      due_at: new Date(overrideDue).toISOString(),
    });
    await refreshWorkspace();
    setOverrideTitle("");
    notify(`Added override "${autoTitle}"`, "success");
  };

  const handleStartMigration = async () => {
    const srcId = Number(sourceCourseId || courses[0]?.id);
    const srcCourse = courses.find((c) => c.id === srcId);
    if (!srcCourse) return;
    await service.startCourseMigration(
      activeProfileId,
      workspace.course.id,
      srcCourse.id,
      srcCourse.name,
      migShift,
      oldStart,
      newStart
    );
    await refreshWorkspace();
    notify(`Started course content migration from ${srcCourse.course_code}`, "success");
  };

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1>Bulk Power Tools</h1>
          <div className="view-subtitle">
            Parallel Rust-backed batch operations that turn 45 minutes of Canvas clicking into 1 second.
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "dates" ? "active" : ""}`} onClick={() => setTab("dates")}>
            <CalendarClock size={13} /> Semester Date Shifter
          </button>
          <button className={`tab ${tab === "publish" ? "active" : ""}`} onClick={() => setTab("publish")}>
            <CheckSquare size={13} /> Batch Publish
          </button>
          <button className={`tab ${tab === "overrides" ? "active" : ""}`} onClick={() => setTab("overrides")}>
            <GitBranch size={13} /> Section Overrides
          </button>
          <button className={`tab ${tab === "migrations" ? "active" : ""}`} onClick={() => setTab("migrations")}>
            <Copy size={13} /> Course Copy / Migrations
          </button>
        </div>
      </div>

      {tab === "dates" && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="panel panel-body">
            <div className="grid-3" style={{ alignItems: "end" }}>
              <label className="field">
                <span className="field-label">Shift Offset (Days)</span>
                <div className="row">
                  <input
                    className="input mono"
                    type="number"
                    value={shiftDays}
                    onChange={(e) => setShiftDays(Number(e.target.value))}
                  />
                  <button className="btn btn-sm" onClick={() => setShiftDays(7)}>+1 wk</button>
                  <button className="btn btn-sm" onClick={() => setShiftDays(140)}>+1 sem</button>
                </div>
              </label>
              <div className="row" style={{ alignItems: "flex-end" }}>
                <label className="field" style={{ flex: 1 }}>
                  <span className="field-label">Old Term Start</span>
                  <input className="input mono" type="date" value={oldStart} onChange={(e) => setOldStart(e.target.value)} />
                </label>
                <label className="field" style={{ flex: 1 }}>
                  <span className="field-label">New Term Start</span>
                  <input className="input mono" type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
                </label>
                <button className="btn" onClick={calcDeltaFromTerms}>Calc</button>
              </div>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-primary" disabled={busy} onClick={runDateShift}>
                  <CalendarClock size={14} /> Apply Shift ({shiftDays >= 0 ? `+${shiftDays}d` : `${shiftDays}d`})
                </button>
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>Include</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Current Due Date</th>
                  <th></th>
                  <th>Shifted Due Date</th>
                </tr>
              </thead>
              <tbody>
                {shiftableItems.map((it) => {
                  const checked = selectedShiftIds[it.key] ?? true;
                  return (
                    <tr key={it.key}>
                      <td>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setSelectedShiftIds((p) => ({ ...p, [it.key]: e.target.checked }))}
                        />
                      </td>
                      <td><span className="badge">{it.kind}</span></td>
                      <td style={{ fontWeight: 500 }}>{it.name}</td>
                      <td className="mono" style={{ color: "var(--text-secondary)" }}>
                        {it.due_at ? new Date(it.due_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"}
                      </td>
                      <td style={{ color: "var(--text-muted)" }}><ArrowRight size={13} /></td>
                      <td className="mono" style={{ color: checked ? "var(--om-accent)" : "var(--text-muted)", fontWeight: 600 }}>
                        {checked ? previewShift(it.due_at, shiftDays) : "unchanged"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "publish" && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row-between">
            <div className="row">
              <button
                className="btn btn-sm"
                onClick={() => {
                  const next: Record<string, boolean> = {};
                  publishableItems.filter((x) => !x.published).forEach((x) => (next[x.key] = true));
                  setSelectedPubKeys(next);
                }}
              >
                Select All Drafts
              </button>
              <button
                className="btn btn-sm"
                onClick={() => {
                  const next: Record<string, boolean> = {};
                  publishableItems.forEach((x) => (next[x.key] = true));
                  setSelectedPubKeys(next);
                }}
              >
                Select All
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => setSelectedPubKeys({})}>
                Clear
              </button>
            </div>
            <div className="row">
              <button className="btn" disabled={busy} onClick={() => runBatchPublish(false)}>
                <EyeOff size={13} /> Unpublish Selected
              </button>
              <button className="btn btn-primary" disabled={busy} onClick={() => runBatchPublish(true)}>
                <Eye size={13} /> Publish Selected
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>Sel</th>
                  <th>Resource</th>
                  <th>Title</th>
                  <th>Current Status</th>
                </tr>
              </thead>
              <tbody>
                {publishableItems.map((it) => (
                  <tr key={it.key}>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedPubKeys[it.key])}
                        onChange={(e) => setSelectedPubKeys((p) => ({ ...p, [it.key]: e.target.checked }))}
                      />
                    </td>
                    <td><span className="badge">{it.kind}</span></td>
                    <td style={{ fontWeight: 500 }}>{it.name}</td>
                    <td>
                      {it.published ? (
                        <span className="badge badge-green">Published</span>
                      ) : (
                        <span className="badge">Draft</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "overrides" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <form className="panel" onSubmit={handleCreateOverride}>
            <div className="panel-header">
              <strong>Add Section or Student Extension Override</strong>
            </div>
            <div className="panel-body stack">
              <label className="field">
                <span className="field-label">Assignment</span>
                <select
                  className="select"
                  value={overrideAssignId || String(workspace.assignments[0]?.id ?? "")}
                  onChange={(e) => setOverrideAssignId(e.target.value)}
                >
                  {workspace.assignments.map((a) => (
                    <option key={a.id} value={String(a.id)}>{a.name}</option>
                  ))}
                </select>
              </label>
              <div className="tabs" style={{ width: "fit-content" }}>
                <button type="button" className={`tab ${overrideTargetType === "section" ? "active" : ""}`} onClick={() => { setOverrideTargetType("section"); setOverrideTargetId(""); }}>
                  Course Section
                </button>
                <button type="button" className={`tab ${overrideTargetType === "student" ? "active" : ""}`} onClick={() => { setOverrideTargetType("student"); setOverrideTargetId(""); }}>
                  Individual Student
                </button>
              </div>
              <label className="field">
                <span className="field-label">{overrideTargetType === "section" ? "Target Section" : "Target Student"}</span>
                <select
                  className="select"
                  value={overrideTargetId}
                  onChange={(e) => setOverrideTargetId(e.target.value)}
                >
                  {overrideTargetType === "section"
                    ? workspace.sections.map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)
                    : workspace.enrollments.map((e) => <option key={e.user_id} value={String(e.user_id)}>{e.user.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">New Due Date</span>
                <input className="input mono" type="datetime-local" value={overrideDue} onChange={(e) => setOverrideDue(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Label (optional)</span>
                <input className="input" placeholder="e.g. 48h Athletic Travel Extension" value={overrideTitle} onChange={(e) => setOverrideTitle(e.target.value)} />
              </label>
              <button type="submit" className="btn btn-primary">
                <Plus size={13} /> Create Override
              </button>
            </div>
          </form>

          <div className="panel">
            <div className="panel-header">
              <strong>Active Assignment Overrides</strong>
            </div>
            <div className="panel-body stack">
              {workspace.assignments.flatMap((a) => (a.overrides ?? []).map((o) => ({ a, o }))).length === 0 ? (
                <div style={{ color: "var(--text-muted)" }}>No active overrides yet.</div>
              ) : (
                workspace.assignments
                  .flatMap((a) => (a.overrides ?? []).map((o) => ({ a, o })))
                  .map(({ a, o }) => (
                    <div key={o.id} className="row-between" style={{ padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{a.name}</div>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{o.title}</div>
                      </div>
                      <span className="badge badge-cyan">
                        Due {o.due_at ? new Date(o.due_at).toLocaleDateString() : "—"}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "migrations" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="panel">
            <div className="panel-header">
              <strong>Copy Content into {workspace.course.course_code}</strong>
            </div>
            <div className="panel-body stack">
              <label className="field">
                <span className="field-label">Source Course</span>
                <select className="select" value={sourceCourseId} onChange={(e) => setSourceCourseId(e.target.value)}>
                  {courses.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.course_code} — {c.name} ({c.term?.name ?? "Term"})
                    </option>
                  ))}
                </select>
              </label>
              <label className="row" style={{ fontSize: 12.5 }}>
                <input type="checkbox" checked={migShift} onChange={(e) => setMigShift(e.target.checked)} />
                <span>Automatically shift assignment dates during import</span>
              </label>
              {migShift && (
                <div className="grid-2">
                  <label className="field">
                    <span className="field-label">Source Term Start</span>
                    <input className="input mono" type="date" value={oldStart} onChange={(e) => setOldStart(e.target.value)} />
                  </label>
                  <label className="field">
                    <span className="field-label">Target Term Start</span>
                    <input className="input mono" type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
                  </label>
                </div>
              )}
              <button className="btn btn-primary" onClick={handleStartMigration}>
                <Copy size={14} /> Run Content Migration
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <strong>Migration &amp; Blueprint History</strong>
            </div>
            <div className="panel-body stack">
              {workspace.migrations.length === 0 ? (
                <div style={{ color: "var(--text-muted)" }}>No content migrations recorded for this course.</div>
              ) : (
                workspace.migrations.map((m) => (
                  <div key={m.id} className="row-between" style={{ padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{m.source_course_name}</div>
                      <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {m.migration_type} · {new Date(m.created_at).toLocaleDateString()}
                        {m.date_shift_applied ? " · dates shifted" : ""}
                      </div>
                    </div>
                    <span className="badge badge-green">{m.workflow_state} ({m.progress_pct}%)</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
