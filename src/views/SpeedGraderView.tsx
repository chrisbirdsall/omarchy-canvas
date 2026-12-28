import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileCode2,
  MessageSquare,
  Paperclip,
  Send,
  Sparkles,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import type { RubricCriterionScore } from "../types/canvas";

const QUICK_FEEDBACK = [
  "Clean implementation, well-structured, and passes all edge-case tests.",
  "Strong technical reasoning—see rubric notes for minor points.",
  "Check resource cleanup / error handling paths.",
  "Good progress; stop by office hours if you'd like to review this together.",
];

export const SpeedGraderView: React.FC = () => {
  const {
    workspace,
    service,
    activeProfileId,
    speedGraderAssignmentId,
    refreshWorkspace,
    notify,
  } = useApp();

  const assignments = workspace?.assignments ?? [];
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number>(
    speedGraderAssignmentId ?? assignments[0]?.id ?? 0
  );
  const [filter, setFilter] = useState<"all" | "ungraded" | "late" | "missing">("all");
  const [selectedUserId, setSelectedUserId] = useState<number>(0);

  const [gradeInput, setGradeInput] = useState("");
  const [statusPolicy, setStatusPolicy] = useState<"none" | "late" | "missing" | "extended">("none");
  const [excused, setExcused] = useState(false);
  const [comment, setComment] = useState("");
  const [rubricScores, setRubricScores] = useState<Record<string, RubricCriterionScore>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (speedGraderAssignmentId && assignments.some((a) => a.id === speedGraderAssignmentId)) {
      setSelectedAssignmentId(speedGraderAssignmentId);
    } else if (assignments.length > 0 && !assignments.some((a) => a.id === selectedAssignmentId)) {
      setSelectedAssignmentId(assignments[0].id);
    }
  }, [assignments, selectedAssignmentId, speedGraderAssignmentId]);

  const assignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) ?? assignments[0] ?? null,
    [assignments, selectedAssignmentId]
  );

  const rows = useMemo(() => {
    if (!workspace || !assignment) return [];
    const byUser = new Map(
      workspace.submissions
        .filter((s) => s.assignment_id === assignment.id)
        .map((s) => [s.user_id, s])
    );
    return workspace.enrollments
      .map((enr) => ({
        enrollment: enr,
        student: enr.user,
        submission: byUser.get(enr.user_id) ?? null,
      }))
      .filter(({ submission }) => {
        if (filter === "ungraded") {
          return submission && submission.workflow_state === "submitted" && submission.score === null && !submission.excused;
        }
        if (filter === "late") return Boolean(submission?.late);
        if (filter === "missing") return Boolean(submission?.missing || !submission?.submitted_at);
        return true;
      });
  }, [assignment, filter, workspace]);

  useEffect(() => {
    if (rows.length > 0 && !rows.some((r) => r.student.id === selectedUserId)) {
      setSelectedUserId(rows[0].student.id);
    }
  }, [rows, selectedUserId]);

  const activeIdx = rows.findIndex((r) => r.student.id === selectedUserId);
  const current = rows[activeIdx] ?? rows[0] ?? null;

  // Sync grading form whenever student/assignment changes
  useEffect(() => {
    if (!current) return;
    const sub = current.submission;
    setGradeInput(sub?.score !== null && sub?.score !== undefined ? String(sub.score) : sub?.grade ?? "");
    setExcused(Boolean(sub?.excused));
    setStatusPolicy((sub?.late_policy_status as "none" | "late" | "missing" | "extended") || (sub?.missing ? "missing" : sub?.late ? "late" : "none"));
    setRubricScores(sub?.rubric_assessment ? structuredClone(sub.rubric_assessment) : {});
    setComment("");
  }, [current?.student.id, assignment?.id]);

  const selectByOffset = useCallback(
    (delta: number) => {
      if (rows.length === 0) return;
      const next = Math.max(0, Math.min(rows.length - 1, activeIdx + delta));
      setSelectedUserId(rows[next].student.id);
    },
    [activeIdx, rows]
  );

  const handleSave = useCallback(
    async (advanceNext: boolean) => {
      if (!workspace || !assignment || !current) return;
      setSaving(true);
      try {
        await service.gradeSubmission(activeProfileId, workspace.course.id, assignment.id, current.student.id, {
          posted_grade: excused ? undefined : gradeInput,
          excuse: excused,
          late_policy_status: statusPolicy,
          comment: comment.trim() || undefined,
          rubric_assessment: Object.keys(rubricScores).length > 0 ? rubricScores : undefined,
        });
        await refreshWorkspace();
        setComment("");
        notify(`Saved grade for ${current.student.name}`, "success");
        if (advanceNext && activeIdx < rows.length - 1) {
          selectByOffset(1);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), "error");
      } finally {
        setSaving(false);
      }
    },
    [
      activeIdx,
      activeProfileId,
      assignment,
      comment,
      current,
      excused,
      gradeInput,
      notify,
      refreshWorkspace,
      rows.length,
      rubricScores,
      selectByOffset,
      service,
      statusPolicy,
      workspace,
    ]
  );

  // Keyboard-first grading shortcuts: j/k next/prev student, Ctrl+Enter Save & Next
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSave(true);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        selectByOffset(1);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        selectByOffset(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSave, selectByOffset]);

  if (!workspace || !assignment) {
    return (
      <div className="view-scroll">
        <div className="empty-state">Select a course with assignments to open SpeedGrader.</div>
      </div>
    );
  }

  const rubric =
    assignment.rubric ??
    workspace.rubrics.find((r) => r.id === assignment.rubric_id)?.criteria ??
    null;

  const pickRating = (criterionId: string, ratingId: string, points: number) => {
    const next = {
      ...rubricScores,
      [criterionId]: { ...rubricScores[criterionId], rating_id: ratingId, points },
    };
    setRubricScores(next);
    const total = Object.values(next).reduce((sum, item) => sum + (Number(item.points) || 0), 0);
    setGradeInput(String(total));
    setExcused(false);
  };

  return (
    <div className="split-pane split-3">
      {/* LEFT PANE: Assignment selector + student queue */}
      <div className="pane">
        <div className="pane-head" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <select
            className="select"
            value={assignment.id}
            onChange={(e) => setSelectedAssignmentId(Number(e.target.value))}
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.needs_grading_count ?? 0} ungraded)
              </option>
            ))}
          </select>
          <div className="tabs" style={{ width: "100%", justifyContent: "space-between" }}>
            {(["all", "ungraded", "late", "missing"] as const).map((f) => (
              <button
                key={f}
                className={`tab ${filter === f ? "active" : ""}`}
                style={{ flex: 1, justifyContent: "center", padding: "4px 6px", fontSize: 11.5 }}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? "All" : f === "ungraded" ? "Queue" : f === "late" ? "Late" : "Miss"}
              </button>
            ))}
          </div>
        </div>
        <div className="pane-scroll stack" style={{ gap: 4 }}>
          {rows.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              No students match this filter.
            </div>
          ) : (
            rows.map(({ student, submission }) => {
              const selected = current?.student.id === student.id;
              const isUngraded = submission?.workflow_state === "submitted" && submission.score === null && !submission.excused;
              return (
                <button
                  key={student.id}
                  onClick={() => setSelectedUserId(student.id)}
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: "var(--radius-sm)",
                    border: `1px solid ${selected ? "var(--border-accent)" : "transparent"}`,
                    background: selected ? "var(--bg-accent-soft)" : "transparent",
                  }}
                >
                  <div className="row-between">
                    <span style={{ fontWeight: 500, fontSize: 12.5 }}>{student.name}</span>
                    {submission?.excused ? (
                      <span className="badge badge-cyan">EX</span>
                    ) : submission?.score !== null && submission?.score !== undefined ? (
                      <span className="mono" style={{ fontSize: 12, color: "var(--om-green)", fontWeight: 600 }}>
                        {submission.score}/{assignment.points_possible}
                      </span>
                    ) : isUngraded ? (
                      <span className="badge badge-yellow">Grade</span>
                    ) : (
                      <span className="badge badge-red">Missing</span>
                    )}
                  </div>
                  <div className="row" style={{ marginTop: 3, gap: 6, fontSize: 11, color: "var(--text-muted)" }}>
                    <span>{student.sis_user_id ?? student.login_id}</span>
                    {submission?.late && <span style={{ color: "var(--om-yellow)" }}>· Late</span>}
                    {submission?.submission_comments && submission.submission_comments.length > 0 && (
                      <span>· {submission.submission_comments.length} comment</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* CENTER PANE: Submission content & attachments */}
      <div className="pane">
        <div className="pane-head">
          <div className="row" style={{ minWidth: 0 }}>
            <strong>{current?.student.name ?? "No student selected"}</strong>
            {current?.submission?.submitted_at && (
              <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                Submitted {new Date(current.submission.submitted_at).toLocaleString()}
              </span>
            )}
          </div>
          <div className="row">
            <button className="btn btn-sm btn-icon" onClick={() => selectByOffset(-1)} title="Previous student (k)">
              <ChevronUp size={14} />
            </button>
            <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {rows.length > 0 ? `${activeIdx + 1}/${rows.length}` : "0/0"}
            </span>
            <button className="btn btn-sm btn-icon" onClick={() => selectByOffset(1)} title="Next student (j)">
              <ChevronDown size={14} />
            </button>
          </div>
        </div>
        <div className="pane-scroll stack" style={{ gap: 14 }}>
          {!current?.submission || (!current.submission.body && (!current.submission.attachments || current.submission.attachments.length === 0)) ? (
            <div className="empty-state">
              <FileCode2 size={28} />
              <h3>No submission content</h3>
              <p>This student has not submitted work for {assignment.name} yet.</p>
            </div>
          ) : (
            <>
              {current.submission.body && (
                <div className="panel">
                  <div className="panel-header">
                    <span className="field-label">Submission Entry</span>
                    <span className="badge">Attempt #{current.submission.attempt ?? 1}</span>
                  </div>
                  <div
                    className="panel-body prose"
                    dangerouslySetInnerHTML={{ __html: current.submission.body }}
                  />
                </div>
              )}

              {current.submission.attachments && current.submission.attachments.length > 0 && (
                <div className="panel">
                  <div className="panel-header">
                    <div className="row">
                      <Paperclip size={14} />
                      <span className="field-label">Attached Files ({current.submission.attachments.length})</span>
                    </div>
                  </div>
                  <div className="panel-body stack">
                    {current.submission.attachments.map((att) => (
                      <div key={att.id} className="stack" style={{ gap: 6 }}>
                        <div className="row-between">
                          <span className="mono" style={{ fontWeight: 600, fontSize: 12.5 }}>{att.display_name}</span>
                          <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                            {(att.size / 1024).toFixed(1)} KB · {att.content_type}
                          </span>
                        </div>
                        {att.preview_text && <pre className="code-block">{att.preview_text}</pre>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="panel">
            <div className="panel-header">
              <div className="row">
                <MessageSquare size={14} />
                <span className="field-label">
                  Submission Comments ({current?.submission?.submission_comments?.length ?? 0})
                </span>
              </div>
            </div>
            <div className="panel-body stack">
              {!current?.submission?.submission_comments?.length ? (
                <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>No comments yet.</div>
              ) : (
                current.submission.submission_comments.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-rail)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div className="row-between" style={{ marginBottom: 4 }}>
                      <strong style={{ fontSize: 12 }}>{c.author_name}</strong>
                      <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                        {new Date(c.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5 }}>{c.comment}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT PANE: Grading cockpit + interactive rubric */}
      <div className="pane">
        <div className="pane-head">
          <strong>Assessment &amp; Rubric</strong>
          <kbd>Ctrl+Enter Save &amp; Next</kbd>
        </div>
        <div className="pane-scroll stack" style={{ gap: 14 }}>
          <div className="panel">
            <div className="panel-body stack">
              <div className="row-between">
                <span className="field-label">Score (out of {assignment.points_possible})</span>
                <label className="row" style={{ fontSize: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={excused}
                    onChange={(e) => setExcused(e.target.checked)}
                  />
                  <span>Excuse (EX)</span>
                </label>
              </div>
              <div className="row">
                <input
                  className="input mono"
                  style={{ fontSize: 18, fontWeight: 600 }}
                  placeholder="—"
                  disabled={excused}
                  value={excused ? "EX" : gradeInput}
                  onChange={(e) => setGradeInput(e.target.value)}
                />
                <button
                  className="btn"
                  onClick={() => {
                    setExcused(false);
                    setGradeInput(String(assignment.points_possible));
                  }}
                >
                  Full ({assignment.points_possible})
                </button>
              </div>
              <div className="field">
                <span className="field-label">Submission Status Override</span>
                <div className="tabs" style={{ width: "100%" }}>
                  {(["none", "late", "missing", "extended"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`tab ${statusPolicy === st ? "active" : ""}`}
                      style={{ flex: 1, justifyContent: "center", fontSize: 11.5 }}
                      onClick={() => setStatusPolicy(st)}
                    >
                      {st === "none" ? "Normal" : st.charAt(0).toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {rubric && rubric.length > 0 && (
            <div className="panel">
              <div className="panel-header">
                <div className="row">
                  <Sparkles size={13} style={{ color: "var(--om-accent)" }} />
                  <span className="field-label">Click-to-Score Rubric</span>
                </div>
                <span className="mono" style={{ fontSize: 11.5, color: "var(--om-accent)" }}>
                  {Object.values(rubricScores).reduce((s, x) => s + (Number(x.points) || 0), 0)} / {assignment.points_possible}
                </span>
              </div>
              <div className="panel-body stack" style={{ gap: 12 }}>
                {rubric.map((crit) => {
                  const chosen = rubricScores[crit.id];
                  return (
                    <div key={crit.id} className="stack" style={{ gap: 6 }}>
                      <div className="row-between">
                        <strong style={{ fontSize: 12 }}>{crit.description}</strong>
                        <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {chosen ? chosen.points : "—"} / {crit.points}
                        </span>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(crit.ratings.length, 2)}, 1fr)`, gap: 5 }}>
                        {crit.ratings.map((r) => {
                          const active = chosen?.rating_id === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => pickRating(crit.id, r.id, r.points)}
                              style={{
                                textAlign: "left",
                                padding: "6px 8px",
                                borderRadius: "var(--radius-xs)",
                                border: `1px solid ${active ? "var(--om-accent)" : "var(--border-subtle)"}`,
                                background: active ? "var(--bg-accent-soft)" : "var(--bg-input)",
                                fontSize: 11.5,
                              }}
                            >
                              <div className="row-between">
                                <span style={{ fontWeight: 600 }}>{r.description}</span>
                                <span className="mono" style={{ color: active ? "var(--om-accent)" : "var(--text-muted)" }}>
                                  {r.points}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="panel">
            <div className="panel-header">
              <span className="field-label">Feedback Comment</span>
            </div>
            <div className="panel-body stack">
              <textarea
                className="textarea"
                placeholder="Write constructive feedback for the student..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {QUICK_FEEDBACK.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="btn btn-sm"
                    style={{ fontSize: 11, height: "auto", padding: "3px 7px", whiteSpace: "normal", textAlign: "left" }}
                    onClick={() => setComment((prev) => (prev ? `${prev} ${chip}` : chip))}
                  >
                    + {chip.slice(0, 34)}…
                  </button>
                ))}
              </div>
              <div className="row" style={{ justifyContent: "flex-end", marginTop: 4 }}>
                <button className="btn" disabled={saving || !current} onClick={() => handleSave(false)}>
                  <Check size={13} /> Save
                </button>
                <button className="btn btn-primary" disabled={saving || !current} onClick={() => handleSave(true)}>
                  <Send size={13} /> Save &amp; Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
