import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckSquare,
  Clock,
  FileSpreadsheet,
  KeyRound,
  Mail,
  Megaphone,
  Terminal,
  Wand2,
} from "lucide-react";
import { useApp } from "../store/AppContext";

function fmtDate(iso?: string | null): string {
  if (!iso) return "No due date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export const DashboardView: React.FC = () => {
  const {
    workspace,
    courses,
    conversations,
    activeProfileId,
    setActiveView,
    openSpeedGrader,
    selectCourse,
    setProfileModalOpen,
  } = useApp();

  if (!workspace) {
    return (
      <div className="view-scroll">
        <div className="empty-state">
          <BookOpen size={28} />
          <h2>No course loaded</h2>
          <p>Connect a Canvas institution profile or switch to Demo Sandbox Mode.</p>
          <button className="btn btn-primary" onClick={() => setProfileModalOpen(true)}>
            <KeyRound size={14} /> Open Profile Manager
          </button>
        </div>
      </div>
    );
  }

  const ungradedAssignments = workspace.assignments.filter((a) => (a.needs_grading_count ?? 0) > 0);
  const totalUngraded = ungradedAssignments.reduce((acc, a) => acc + (a.needs_grading_count ?? 0), 0);
  const atRiskCount = workspace.analytics.filter((s) => s.risk_level === "at_risk").length;
  const unreadInbox = conversations.filter((c) => c.workflow_state === "unread").length;
  const publishedModules = workspace.modules.filter((m) => m.published).length;

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1>{workspace.course.name}</h1>
          <div className="view-subtitle">
            {workspace.course.course_code} · {workspace.course.term?.name ?? "Active Term"} ·{" "}
            {workspace.sections.length} section{workspace.sections.length === 1 ? "" : "s"} ·{" "}
            {workspace.enrollments.length} enrolled students
          </div>
        </div>
        <div className="view-actions">
          {!activeProfileId && (
            <button className="btn" onClick={() => setProfileModalOpen(true)}>
              <KeyRound size={14} /> Connect Live Canvas
            </button>
          )}
          <button className="btn" onClick={() => setActiveView("bulk")}>
            <Wand2 size={14} /> Bulk Power Tools
          </button>
          <button
            className="btn btn-primary"
            onClick={() => openSpeedGrader(ungradedAssignments[0]?.id ?? workspace.assignments[0]?.id)}
          >
            <CheckSquare size={14} /> Start Grading Queue ({totalUngraded})
          </button>
        </div>
      </div>

      <div className="metrics-strip">
        <div className="metric-tile">
          <span className="metric-label">Needs Grading</span>
          <span className="metric-value" style={{ color: totalUngraded > 0 ? "var(--om-yellow)" : "var(--om-green)" }}>
            {totalUngraded}
          </span>
          <span className="metric-sub">
            across {ungradedAssignments.length} assignment{ungradedAssignments.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Students Active</span>
          <span className="metric-value">{workspace.enrollments.length}</span>
          <span className="metric-sub">{workspace.sections.length} course sections</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Modules Published</span>
          <span className="metric-value">
            {publishedModules}/{workspace.modules.length}
          </span>
          <span className="metric-sub">{workspace.assignments.length} total assignments</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">At-Risk Triage</span>
          <span className="metric-value" style={{ color: atRiskCount > 0 ? "var(--om-red)" : "var(--om-green)" }}>
            {atRiskCount}
          </span>
          <span className="metric-sub">missing work or &lt; 70% score</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Unread Inbox</span>
          <span className="metric-value" style={{ color: unreadInbox > 0 ? "var(--om-accent)" : undefined }}>
            {unreadInbox}
          </span>
          <span className="metric-sub">{conversations.length} total threads</span>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="panel">
          <div className="panel-header">
            <div className="row">
              <CheckSquare size={15} style={{ color: "var(--om-yellow)" }} />
              <h2>Grading Queue</h2>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={() => setActiveView("gradebook")}>
              <FileSpreadsheet size={13} /> Open Gradebook
            </button>
          </div>
          {workspace.assignments.length === 0 ? (
            <div className="empty-state">No assignments in this course yet.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Due</th>
                  <th>Queue</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {workspace.assignments.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{a.name}</div>
                      <div className="row" style={{ marginTop: 2, gap: 6 }}>
                        <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {a.points_possible} pts
                        </span>
                        {!a.published && <span className="badge">Draft</span>}
                        {a.post_manually && <span className="badge badge-cyan">Manual Post</span>}
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                      {fmtDate(a.due_at)}
                    </td>
                    <td>
                      {a.needs_grading_count ? (
                        <span className="badge badge-yellow">{a.needs_grading_count} ungraded</span>
                      ) : (
                        <span className="badge badge-green">All graded</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => openSpeedGrader(a.id)}
                      >
                        Grade <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="stack">
          <div className="panel">
            <div className="panel-header">
              <div className="row">
                <AlertTriangle size={15} style={{ color: "var(--om-red)" }} />
                <h2>Student Triage &amp; Quick Workflows</h2>
              </div>
              <button className="btn btn-sm btn-ghost" onClick={() => setActiveView("students")}>
                Full Analytics
              </button>
            </div>
            <div className="panel-body stack">
              {workspace.analytics.filter((s) => s.risk_level !== "on_track").length === 0 ? (
                <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>
                  All students are currently on track with submissions and engagement.
                </div>
              ) : (
                workspace.analytics
                  .filter((s) => s.risk_level !== "on_track")
                  .slice(0, 4)
                  .map((s) => (
                    <div key={s.user_id} className="row-between" style={{ padding: "6px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>{s.student_name}</div>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                          {s.tardiness_breakdown.missing} missing · {s.tardiness_breakdown.late} late · {s.page_views} page views
                        </div>
                      </div>
                      <div className="row">
                        <span className="mono" style={{ fontWeight: 600 }}>
                          {s.current_score !== null ? `${s.current_score.toFixed(1)}%` : "—"}
                        </span>
                        <span className={`badge ${s.risk_level === "at_risk" ? "badge-red" : "badge-yellow"}`}>
                          {s.risk_level === "at_risk" ? "At Risk" : "Watch"}
                        </span>
                      </div>
                    </div>
                  ))
              )}

              <div className="grid-2" style={{ marginTop: 4 }}>
                <button className="btn" onClick={() => setActiveView("architecture")}>
                  <BookOpen size={13} /> Edit Modules &amp; Syllabus
                </button>
                <button className="btn" onClick={() => setActiveView("bulk")}>
                  <Clock size={13} /> Shift Semester Dates
                </button>
                <button className="btn" onClick={() => setActiveView("students")}>
                  <Megaphone size={13} /> Post Announcement
                </button>
                <button className="btn" onClick={() => setActiveView("explorer")}>
                  <Terminal size={13} /> Raw API / GraphQL
                </button>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="row">
                <Mail size={15} style={{ color: "var(--om-accent)" }} />
                <h2>Recent Inbox &amp; All Courses</h2>
              </div>
              <button className="btn btn-sm btn-ghost" onClick={() => setActiveView("students")}>
                Open Inbox
              </button>
            </div>
            <div className="panel-body stack">
              {conversations.slice(0, 3).map((c) => (
                <div
                  key={c.id}
                  className="row-between"
                  style={{ padding: "6px 0", borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      {c.workflow_state === "unread" && <span className="badge badge-accent">New</span>}
                      <strong style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {c.subject}
                      </strong>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                      {c.participants[0]?.name} · {c.context_name}
                    </div>
                  </div>
                  <button className="btn btn-sm btn-ghost" onClick={() => setActiveView("students")}>
                    Reply
                  </button>
                </div>
              ))}

              <div style={{ paddingTop: 4 }}>
                <div className="field-label" style={{ marginBottom: 6 }}>
                  Jump to Another Course
                </div>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  {courses.map((c) => (
                    <button
                      key={c.id}
                      className={`btn btn-sm ${c.id === workspace.course.id ? "btn-primary" : ""}`}
                      onClick={() => selectCourse(c.id)}
                    >
                      {c.course_code}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
