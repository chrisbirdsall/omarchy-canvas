import React, { useMemo, useState } from "react";
import {
  CheckSquare,
  Download,
  Eye,
  EyeOff,
  Mail,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import { Modal } from "../components/Common/Modal";

export const GradebookView: React.FC = () => {
  const { workspace, service, activeProfileId, refreshWorkspace, openSpeedGrader, notify } = useApp();

  const [search, setSearch] = useState("");
  const [sectionId, setSectionId] = useState<string>("all");
  const [groupId, setGroupId] = useState<string>("all");
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [actionAssignmentId, setActionAssignmentId] = useState<number | null>(null);
  const [defaultGrade, setDefaultGrade] = useState("0");
  const [curveBoost, setCurveBoost] = useState("5");
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgThreshold, setMsgThreshold] = useState("75");

  const assignments = useMemo(() => {
    if (!workspace) return [];
    return workspace.assignments.filter((a) => groupId === "all" || String(a.assignment_group_id) === groupId);
  }, [groupId, workspace]);

  const enrollments = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    return workspace.enrollments.filter((e) => {
      if (sectionId !== "all" && String(e.course_section_id) !== sectionId) return false;
      if (q && !`${e.user.name} ${e.user.email} ${e.user.sis_user_id ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search, sectionId, workspace]);

  const subMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof workspace>["submissions"][number]>();
    for (const s of workspace?.submissions ?? []) {
      map.set(`${s.user_id}:${s.assignment_id}`, s);
    }
    return map;
  }, [workspace]);

  if (!workspace) {
    return <div className="view-scroll"><div className="empty-state">No course loaded.</div></div>;
  }

  const commitCell = async (userId: number, assignmentId: number) => {
    const key = `${userId}:${assignmentId}`;
    const raw = editing[key];
    if (raw === undefined) return;
    setEditing((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      const isEx = trimmed.toUpperCase() === "EX";
      await service.gradeSubmission(activeProfileId, workspace.course.id, assignmentId, userId, {
        posted_grade: isEx ? undefined : trimmed,
        excuse: isEx,
      });
      await refreshWorkspace();
      notify("Grade updated", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const exportCsv = () => {
    const headers = ["Student", "SIS ID", "Section", ...assignments.map((a) => `${a.name} (${a.points_possible})`), "Current Score"];
    const rows = enrollments.map((e) => {
      const sec = workspace.sections.find((s) => s.id === e.course_section_id)?.name ?? "";
      const cells = assignments.map((a) => {
        const sub = subMap.get(`${e.user_id}:${a.id}`);
        if (sub?.excused) return "EX";
        return sub?.score !== null && sub?.score !== undefined ? String(sub.score) : "";
      });
      return [e.user.sortable_name, e.user.sis_user_id ?? "", sec, ...cells, e.grades?.current_score?.toFixed(1) ?? ""];
    });
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${workspace.course.course_code}_gradebook.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Exported Canvas-compatible CSV gradebook", "success");
  };

  const activeAssignment = workspace.assignments.find((a) => a.id === actionAssignmentId) ?? null;

  const applyDefaultToUnsubmitted = async () => {
    if (!activeAssignment) return;
    let count = 0;
    for (const enr of enrollments) {
      const sub = subMap.get(`${enr.user_id}:${activeAssignment.id}`);
      if (!sub || (sub.score === null && !sub.excused)) {
        await service.gradeSubmission(activeProfileId, workspace.course.id, activeAssignment.id, enr.user_id, {
          posted_grade: defaultGrade,
        });
        count++;
      }
    }
    await refreshWorkspace();
    notify(`Applied default grade (${defaultGrade}) to ${count} ungraded student(s)`, "success");
  };

  const applyCurveBoost = async () => {
    if (!activeAssignment) return;
    const boost = Number(curveBoost);
    if (Number.isNaN(boost)) return;
    let count = 0;
    for (const enr of enrollments) {
      const sub = subMap.get(`${enr.user_id}:${activeAssignment.id}`);
      if (sub && sub.score !== null && !sub.excused) {
        const nextScore = Math.min(activeAssignment.points_possible, Math.max(0, sub.score + boost));
        await service.gradeSubmission(activeProfileId, workspace.course.id, activeAssignment.id, enr.user_id, {
          posted_grade: String(Number(nextScore.toFixed(1))),
        });
        count++;
      }
    }
    await refreshWorkspace();
    notify(`Adjusted ${count} grades by ${boost >= 0 ? `+${boost}` : boost} pts`, "success");
  };

  const togglePostPolicy = async (assignmentId: number, currentManual: boolean) => {
    await service.updateAssignment(activeProfileId, workspace.course.id, assignmentId, {
      post_manually: !currentManual,
    });
    await refreshWorkspace();
    notify(!currentManual ? "Switched to Manual Grade Posting (grades hidden until posted)" : "Switched to Automatic Grade Posting", "info");
  };

  const messageStudentsBelowThreshold = async () => {
    if (!activeAssignment) return;
    const cutoff = Number(msgThreshold);
    const targets = enrollments.filter((e) => {
      const sub = subMap.get(`${e.user_id}:${activeAssignment.id}`);
      if (!sub || sub.score === null) return true;
      return (sub.score / activeAssignment.points_possible) * 100 < cutoff;
    });
    if (targets.length === 0) {
      notify("No students match that threshold", "info");
      return;
    }
    await service.sendConversation(activeProfileId, {
      recipientIds: targets.map((t) => t.user_id),
      recipientNames: targets.map((t) => t.user.name),
      subject: msgSubject || `Check-in regarding ${activeAssignment.name}`,
      body: msgBody || `Hi — reaching out regarding ${activeAssignment.name}. Please stop by office hours if you'd like feedback or support.`,
      courseId: workspace.course.id,
      contextName: workspace.course.course_code,
    });
    notify(`Sent Canvas Inbox message to ${targets.length} student(s)`, "success");
    setActionAssignmentId(null);
  };

  return (
    <div className="view-scroll" style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="view-header">
        <div>
          <h1>Spreadsheet Gradebook</h1>
          <div className="view-subtitle">
            Click any cell to enter a score or <code>EX</code>, press <kbd>Enter</kbd> to save straight to Canvas.
          </div>
        </div>
        <div className="view-actions">
          <button className="btn" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 12, flexWrap: "wrap" }}>
        <div style={{ position: "relative", minWidth: 220, flex: "1 1 220px", maxWidth: 320 }}>
          <Search size={13} style={{ position: "absolute", left: 10, top: 9, color: "var(--text-muted)" }} />
          <input
            className="input"
            style={{ paddingLeft: 30 }}
            placeholder="Filter students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" style={{ width: 210 }} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
          <option value="all">All Sections ({workspace.sections.length})</option>
          {workspace.sections.map((s) => (
            <option key={s.id} value={String(s.id)}>{s.name}</option>
          ))}
        </select>
        <select className="select" style={{ width: 200 }} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="all">All Assignment Groups</option>
          {workspace.assignmentGroups.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name} ({g.group_weight}%)
            </option>
          ))}
        </select>
        <div className="row" style={{ marginLeft: "auto", fontSize: 11.5, color: "var(--text-muted)" }}>
          <span className="badge badge-accent">Needs Grade</span>
          <span className="badge badge-yellow">Late</span>
          <span className="badge badge-red">Missing</span>
          <span className="badge badge-cyan">Excused</span>
        </div>
      </div>

      <div className="table-wrap" style={{ flex: 1 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th className="sticky-col">Student ({enrollments.length})</th>
              {assignments.map((a) => (
                <th key={a.id} style={{ minWidth: 138 }}>
                  <div className="row-between" style={{ gap: 4 }}>
                    <span
                      style={{ overflow: "hidden", textOverflow: "ellipsis", maxWidth: 115, cursor: "pointer" }}
                      title={a.name}
                      onClick={() => openSpeedGrader(a.id)}
                    >
                      {a.name}
                    </span>
                    <button
                      className="btn-ghost"
                      style={{ color: "var(--text-muted)" }}
                      title="Column tools: curve, default grade, posting policy, message students"
                      onClick={() => setActionAssignmentId(a.id)}
                    >
                      <SlidersHorizontal size={12} />
                    </button>
                  </div>
                  <div className="row" style={{ marginTop: 2, fontSize: 10.5, fontWeight: 400, color: "var(--text-muted)" }}>
                    <span className="mono">{a.points_possible} pts</span>
                    {a.post_manually && <span style={{ color: "var(--om-cyan)" }}>· Manual</span>}
                  </div>
                </th>
              ))}
              <th style={{ textAlign: "right" }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {enrollments.map((enr) => {
              let earned = 0;
              let possible = 0;
              for (const a of workspace.assignments) {
                const sub = subMap.get(`${enr.user_id}:${a.id}`);
                if (sub && sub.score !== null && !sub.excused) {
                  earned += sub.score;
                  possible += a.points_possible;
                }
              }
              const pct = possible > 0 ? (earned / possible) * 100 : enr.grades?.current_score ?? null;
              return (
                <tr key={enr.id}>
                  <td className="sticky-col">
                    <div style={{ fontWeight: 500 }}>{enr.user.name}</div>
                    <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {enr.user.sis_user_id ?? enr.user.login_id}
                    </div>
                  </td>
                  {assignments.map((a) => {
                    const key = `${enr.user_id}:${a.id}`;
                    const sub = subMap.get(key);
                    const val =
                      editing[key] !== undefined
                        ? editing[key]
                        : sub?.excused
                          ? "EX"
                          : sub?.score !== null && sub?.score !== undefined
                            ? String(sub.score)
                            : "";
                    const cellClass = sub?.excused
                      ? "excused"
                      : sub?.missing
                        ? "missing"
                        : sub?.late
                          ? "late"
                          : sub?.workflow_state === "submitted" && sub.score === null
                            ? "ungraded"
                            : "";
                    return (
                      <td key={a.id} className={`gradebook-cell ${cellClass}`}>
                        <input
                          className="gradebook-input"
                          value={val}
                          placeholder={sub?.workflow_state === "submitted" ? "●" : "—"}
                          onChange={(e) => setEditing((prev) => ({ ...prev, [key]: e.target.value }))}
                          onBlur={() => commitCell(enr.user_id, a.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.currentTarget.blur();
                            }
                          }}
                        />
                      </td>
                    );
                  })}
                  <td style={{ textAlign: "right" }} className="mono">
                    <strong>{pct !== null ? `${pct.toFixed(1)}%` : "—"}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(activeAssignment)}
        onClose={() => setActionAssignmentId(null)}
        title={activeAssignment ? `Column Tools — ${activeAssignment.name}` : "Column Tools"}
      >
        {activeAssignment && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="row-between panel" style={{ padding: "10px 12px" }}>
              <div>
                <strong>Grade Posting Policy</strong>
                <div className="field-hint">
                  Currently: {activeAssignment.post_manually ? "Manual (grades hidden until posted)" : "Automatic (visible immediately)"}
                </div>
              </div>
              <div className="row">
                <button className="btn btn-sm" onClick={() => openSpeedGrader(activeAssignment.id)}>
                  <CheckSquare size={13} /> SpeedGrader
                </button>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => togglePostPolicy(activeAssignment.id, Boolean(activeAssignment.post_manually))}
                >
                  {activeAssignment.post_manually ? <><Eye size={13} /> Auto Post</> : <><EyeOff size={13} /> Hide / Manual</>}
                </button>
              </div>
            </div>

            <div className="grid-2">
              <div className="panel panel-body stack">
                <strong>Set Default Grade</strong>
                <span className="field-hint">Fill all blank / ungraded cells with a default score.</span>
                <div className="row">
                  <input className="input mono" value={defaultGrade} onChange={(e) => setDefaultGrade(e.target.value)} />
                  <button className="btn" onClick={applyDefaultToUnsubmitted}>Apply</button>
                </div>
              </div>
              <div className="panel panel-body stack">
                <strong>Curve / Flat Point Boost</strong>
                <span className="field-hint">Add (or subtract) points across graded submissions.</span>
                <div className="row">
                  <input className="input mono" value={curveBoost} onChange={(e) => setCurveBoost(e.target.value)} />
                  <button className="btn" onClick={applyCurveBoost}>Adjust</button>
                </div>
              </div>
            </div>

            <div className="panel panel-body stack">
              <div className="row">
                <Mail size={14} style={{ color: "var(--om-accent)" }} />
                <strong>Message Students Who…</strong>
              </div>
              <div className="row">
                <span className="field-hint">Scored below (%) or haven't submitted:</span>
                <input className="input mono" style={{ width: 80 }} value={msgThreshold} onChange={(e) => setMsgThreshold(e.target.value)} />
              </div>
              <input
                className="input"
                placeholder={`Subject: Check-in on ${activeAssignment.name}`}
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
              />
              <textarea
                className="textarea"
                placeholder="Write a personal note sent via Canvas Inbox..."
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
              />
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-primary" onClick={messageStudentsBelowThreshold}>
                  <Mail size={13} /> Send via Canvas Inbox
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
