import React, { useState } from "react";
import {
  Award,
  Calendar,
  ClipboardCheck,
  Clock,
  Plug,
  Plus,
  Settings,
  Target,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import { Modal } from "../components/Common/Modal";
import type { RubricCriterion } from "../types/canvas";

type AssTab = "quizzes" | "rubrics" | "outcomes" | "calendar" | "settings";

export const QuizzesRubricsView: React.FC = () => {
  const { workspace, service, activeProfileId, refreshWorkspace, notify } = useApp();
  const [tab, setTab] = useState<AssTab>("quizzes");

  // Rubric creator
  const [rubricOpen, setRubricOpen] = useState(false);
  const [rTitle, setRTitle] = useState("");
  const [rCritName, setRCritName] = useState("Correctness & Methodology");
  const [rCritPts, setRCritPts] = useState("50");

  // Calendar event creator
  const [eventOpen, setEventOpen] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evStart, setEvStart] = useState("2026-11-05T15:00");
  const [evEnd, setEvEnd] = useState("2026-11-05T16:30");
  const [evLocation, setEvLocation] = useState("Gates Hall 204");
  const [evDesc, setEvDesc] = useState("");

  if (!workspace) {
    return <div className="view-scroll"><div className="empty-state">No course loaded.</div></div>;
  }

  const handleCreateRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim()) return;
    const pts = Number(rCritPts) || 50;
    const criteria: RubricCriterion[] = [
      {
        id: `crit_${Date.now()}`,
        description: rCritName,
        points: pts,
        ratings: [
          { id: "r_full", description: "Full Marks", points: pts },
          { id: "r_mid", description: "Proficient", points: Math.round(pts * 0.8) },
          { id: "r_low", description: "Developing", points: Math.round(pts * 0.5) },
          { id: "r_zero", description: "No Marks", points: 0 },
        ],
      },
    ];
    await service.saveRubric(activeProfileId, workspace.course.id, {
      title: rTitle.trim(),
      points_possible: pts,
      free_form_criterion_comments: true,
      criteria,
    });
    await refreshWorkspace();
    setRTitle("");
    setRubricOpen(false);
    notify("Rubric created and ready to attach to assignments", "success");
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    await service.createCalendarEvent(activeProfileId, workspace.course.id, {
      title: evTitle.trim(),
      description: evDesc,
      start_at: new Date(evStart).toISOString(),
      end_at: new Date(evEnd).toISOString(),
      location_name: evLocation,
    });
    await refreshWorkspace();
    setEvTitle("");
    setEvDesc("");
    setEventOpen(false);
    notify("Added event to Canvas course calendar", "success");
  };

  const toggleCoursePublish = async () => {
    const nextState = workspace.course.workflow_state === "available" ? "unpublished" : "available";
    await service.updateCourseSettings(activeProfileId, workspace.course.id, { workflow_state: nextState });
    await refreshWorkspace();
    notify(`Course state updated to ${nextState}`, "success");
  };

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1>Quizzes, Rubrics, Outcomes &amp; Settings</h1>
          <div className="view-subtitle">
            Manage assessments, rubric matrices, learning mastery outcomes, calendar events, and LTI external tools.
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "quizzes" ? "active" : ""}`} onClick={() => setTab("quizzes")}>
            <ClipboardCheck size={13} /> Quizzes ({workspace.quizzes.length})
          </button>
          <button className={`tab ${tab === "rubrics" ? "active" : ""}`} onClick={() => setTab("rubrics")}>
            <Award size={13} /> Rubrics ({workspace.rubrics.length})
          </button>
          <button className={`tab ${tab === "outcomes" ? "active" : ""}`} onClick={() => setTab("outcomes")}>
            <Target size={13} /> Outcomes ({workspace.outcomes.length})
          </button>
          <button className={`tab ${tab === "calendar" ? "active" : ""}`} onClick={() => setTab("calendar")}>
            <Calendar size={13} /> Calendar
          </button>
          <button className={`tab ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")}>
            <Settings size={13} /> LTI &amp; Settings
          </button>
        </div>
      </div>

      {tab === "quizzes" && (
        <div className="stack" style={{ gap: 12 }}>
          {workspace.quizzes.length === 0 ? (
            <div className="panel empty-state">No quizzes in this course yet.</div>
          ) : (
            workspace.quizzes.map((q) => (
              <div key={q.id} className="panel">
                <div className="panel-header">
                  <div className="row">
                    <strong>{q.title}</strong>
                    <span className={`badge ${q.published ? "badge-green" : ""}`}>
                      {q.published ? "Published" : "Draft"}
                    </span>
                    <span className="badge">{q.quiz_type.replace("_", " ")}</span>
                  </div>
                  <div className="row mono" style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                    <span><Clock size={12} style={{ verticalAlign: -2 }} /> {q.time_limit ? `${q.time_limit} min` : "Untimed"}</span>
                    <span>· {q.allowed_attempts} attempts</span>
                    <span>· {q.points_possible} pts</span>
                  </div>
                </div>
                <div className="panel-body stack">
                  <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>{q.description}</div>
                  {q.questions && q.questions.length > 0 && (
                    <div className="stack" style={{ gap: 6, marginTop: 4 }}>
                      {q.questions.map((qq, i) => (
                        <div
                          key={qq.id}
                          style={{
                            padding: "8px 10px",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--bg-rail)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <div className="row-between">
                            <strong>Q{i + 1}. {qq.question_name}</strong>
                            <span className="mono" style={{ fontSize: 11, color: "var(--om-accent)" }}>
                              {qq.points_possible} pts · {qq.question_type.replace(/_/g, " ")}
                            </span>
                          </div>
                          <div style={{ fontSize: 12.5, marginTop: 3 }}>{qq.question_text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "rubrics" && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="row-between">
            <span className="field-hint">Rubrics created here integrate directly into the SpeedGrader click-to-score matrix.</span>
            <button className="btn btn-primary" onClick={() => setRubricOpen(true)}>
              <Plus size={14} /> New Rubric
            </button>
          </div>
          {workspace.rubrics.map((r) => (
            <div key={r.id} className="panel">
              <div className="panel-header">
                <strong>{r.title}</strong>
                <span className="badge badge-accent">{r.points_possible} pts total · {r.criteria.length} criteria</span>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Criterion</th>
                    <th>Rating Scale</th>
                    <th style={{ textAlign: "right" }}>Max Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {r.criteria.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{c.description}</div>
                        {c.long_description && <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{c.long_description}</div>}
                      </td>
                      <td>
                        <div className="row" style={{ flexWrap: "wrap" }}>
                          {c.ratings.map((rt) => (
                            <span key={rt.id} className="badge">
                              {rt.description}: {rt.points}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="mono" style={{ textAlign: "right", fontWeight: 600 }}>{c.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {tab === "outcomes" && (
        <div className="stack" style={{ gap: 12 }}>
          {workspace.outcomes.length === 0 ? (
            <div className="panel empty-state">No learning outcomes aligned to this course yet.</div>
          ) : (
            workspace.outcomes.map((o) => (
              <div key={o.id} className="panel panel-body stack">
                <div className="row-between">
                  <div>
                    <strong>{o.title}</strong>
                    <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>{o.description}</div>
                  </div>
                  <div className="row">
                    <span className="badge">{o.calculation_method.replace("_", " ")}</span>
                    <span className="badge badge-green">{o.mastery_rate_pct}% Mastery</span>
                  </div>
                </div>
                <div style={{ height: 7, borderRadius: 99, background: "var(--bg-rail)", overflow: "hidden" }}>
                  <div style={{ width: `${o.mastery_rate_pct}%`, height: "100%", background: "var(--om-green)" }} />
                </div>
                <div className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Mastery threshold: {o.mastery_points}/{o.points_possible} · Aligned to {o.aligned_assignments} assignments
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "calendar" && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row-between">
            <span className="field-hint">Course calendar events synced with <code>/api/v1/calendar_events</code>.</span>
            <button className="btn btn-primary" onClick={() => setEventOpen(true)}>
              <Plus size={14} /> Add Calendar Event
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {workspace.calendarEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{ev.title}</div>
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{ev.description}</div>
                    </td>
                    <td className="mono" style={{ fontSize: 11.5 }}>{new Date(ev.start_at).toLocaleString()}</td>
                    <td className="mono" style={{ fontSize: 11.5 }}>{new Date(ev.end_at).toLocaleString()}</td>
                    <td>{ev.location_name ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="panel">
            <div className="panel-header">
              <strong>Course Configuration</strong>
            </div>
            <div className="panel-body stack">
              <div className="row-between">
                <div>
                  <strong>Publication State</strong>
                  <div className="field-hint">Current workflow_state: <code>{workspace.course.workflow_state}</code></div>
                </div>
                <button className="btn btn-primary" onClick={toggleCoursePublish}>
                  {workspace.course.workflow_state === "available" ? "Unpublish Course" : "Publish Course"}
                </button>
              </div>
              <div className="row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--border-subtle)" }}>
                <span>Default Landing View</span>
                <span className="badge">{workspace.course.default_view ?? "modules"}</span>
              </div>
              <div className="row-between">
                <span>Time Zone</span>
                <span className="mono">{workspace.course.time_zone ?? "America/Los_Angeles"}</span>
              </div>
              <div className="row-between">
                <span>Blueprint Course</span>
                <span className="badge">{workspace.course.blueprint ? "Enabled" : "No"}</span>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="row">
                <Plug size={14} style={{ color: "var(--om-cyan)" }} />
                <strong>External Tools / LTI ({workspace.externalTools.length})</strong>
              </div>
            </div>
            <div className="panel-body stack">
              {workspace.externalTools.map((tool) => (
                <div key={tool.id} className="row-between" style={{ padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                  <div>
                    <div className="row">
                      <strong>{tool.name}</strong>
                      <span className="badge badge-cyan">{tool.version}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>{tool.description}</div>
                  </div>
                  <span className={`badge ${tool.course_navigation_enabled ? "badge-green" : ""}`}>
                    {tool.course_navigation_enabled ? "In Nav" : "Hidden"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal open={rubricOpen} onClose={() => setRubricOpen(false)} title="Create Course Rubric">
        <form className="stack" onSubmit={handleCreateRubric}>
          <label className="field">
            <span className="field-label">Rubric Title</span>
            <input className="input" placeholder="e.g. Final Project Presentation Rubric" value={rTitle} onChange={(e) => setRTitle(e.target.value)} required />
          </label>
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Primary Criterion</span>
              <input className="input" value={rCritName} onChange={(e) => setRCritName(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Points</span>
              <input className="input mono" type="number" value={rCritPts} onChange={(e) => setRCritPts(e.target.value)} required />
            </label>
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setRubricOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Rubric</button>
          </div>
        </form>
      </Modal>

      <Modal open={eventOpen} onClose={() => setEventOpen(false)} title="Add Course Calendar Event">
        <form className="stack" onSubmit={handleCreateEvent}>
          <label className="field">
            <span className="field-label">Event Title</span>
            <input className="input" placeholder="e.g. Exam Review Clinic" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} required />
          </label>
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Start</span>
              <input className="input mono" type="datetime-local" value={evStart} onChange={(e) => setEvStart(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">End</span>
              <input className="input mono" type="datetime-local" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} required />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Location</span>
            <input className="input" value={evLocation} onChange={(e) => setEvLocation(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Description</span>
            <textarea className="textarea" value={evDesc} onChange={(e) => setEvDesc(e.target.value)} />
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setEventOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Event</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
