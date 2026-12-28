import React, { useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Mail,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  Send,
  Users,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import { Modal } from "../components/Common/Modal";

type CommTab = "roster" | "inbox" | "announcements" | "analytics";

export const StudentsCommView: React.FC = () => {
  const {
    workspace,
    conversations,
    service,
    activeProfileId,
    refreshWorkspace,
    refreshConversations,
    notify,
  } = useApp();

  const [tab, setTab] = useState<CommTab>("roster");
  const [selectedConvId, setSelectedConvId] = useState<number>(conversations[0]?.id ?? 0);
  const [replyText, setReplyText] = useState("");

  // Compose modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeToIds, setComposeToIds] = useState<number[]>([]);
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");

  // Announcement / Discussion modal
  const [topicOpen, setTopicOpen] = useState(false);
  const [topicIsAnn, setTopicIsAnn] = useState(true);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicMsg, setTopicMsg] = useState("");
  const [topicPinned, setTopicPinned] = useState(false);

  if (!workspace) {
    return <div className="view-scroll"><div className="empty-state">No course loaded.</div></div>;
  }

  const activeConv = conversations.find((c) => c.id === selectedConvId) ?? conversations[0] ?? null;

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !replyText.trim()) return;
    await service.replyConversation(activeProfileId, activeConv.id, replyText.trim());
    await refreshConversations();
    setReplyText("");
    notify("Reply sent via Canvas Inbox", "success");
  };

  const handleSendCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    const recipients = composeToIds.length > 0 ? composeToIds : workspace.enrollments.map((x) => x.user_id);
    const names = recipients.map(
      (id) => workspace.enrollments.find((x) => x.user_id === id)?.user.name ?? `User ${id}`
    );
    await service.sendConversation(activeProfileId, {
      recipientIds: recipients,
      recipientNames: names,
      subject: composeSubject || `${workspace.course.course_code} Update`,
      body: composeBody,
      courseId: workspace.course.id,
      contextName: workspace.course.course_code,
    });
    await refreshConversations();
    setComposeOpen(false);
    setComposeSubject("");
    setComposeBody("");
    notify(`Sent message to ${recipients.length} recipient(s)`, "success");
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    await service.createDiscussionOrAnnouncement(activeProfileId, workspace.course.id, {
      title: topicTitle.trim(),
      message: topicMsg || "<p></p>",
      is_announcement: topicIsAnn,
      pinned: topicPinned,
    });
    await refreshWorkspace();
    setTopicTitle("");
    setTopicMsg("");
    setTopicOpen(false);
    notify(topicIsAnn ? "Announcement posted to course" : "Discussion topic created", "success");
  };

  const openAtRiskMessage = () => {
    const atRiskIds = workspace.analytics.filter((s) => s.risk_level !== "on_track").map((s) => s.user_id);
    setComposeToIds(atRiskIds);
    setComposeSubject(`Checking in — ${workspace.course.course_code}`);
    setComposeBody(
      "Hi! I noticed a couple of recent late or missing items in Canvas. I'd love to catch up during office hours this week so we can make a plan together."
    );
    setComposeOpen(true);
  };

  return (
    <div className="view-scroll" style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="view-header">
        <div>
          <h1>Students, Inbox &amp; Analytics</h1>
          <div className="view-subtitle">
            Roster, Sections, Student Groups, Canvas Inbox, Announcements, Discussions, and At-Risk Triage.
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "roster" ? "active" : ""}`} onClick={() => setTab("roster")}>
            <Users size={13} /> Roster &amp; Groups
          </button>
          <button className={`tab ${tab === "inbox" ? "active" : ""}`} onClick={() => setTab("inbox")}>
            <Mail size={13} /> Inbox ({conversations.length})
          </button>
          <button className={`tab ${tab === "announcements" ? "active" : ""}`} onClick={() => setTab("announcements")}>
            <Megaphone size={13} /> Announcements &amp; Discussions
          </button>
          <button className={`tab ${tab === "analytics" ? "active" : ""}`} onClick={() => setTab("analytics")}>
            <BarChart3 size={13} /> Analytics &amp; Triage
          </button>
        </div>
      </div>

      {tab === "roster" && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="row-between">
            <div className="row" style={{ flexWrap: "wrap" }}>
              {workspace.sections.map((sec) => (
                <span key={sec.id} className="badge badge-accent">
                  {sec.name} ({sec.total_students ?? 0})
                </span>
              ))}
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                setComposeToIds(workspace.enrollments.map((e) => e.user_id));
                setComposeOpen(true);
              }}
            >
              <Mail size={13} /> Message Class
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>SIS / Login</th>
                  <th>Section</th>
                  <th>Current Score</th>
                  <th>Activity Time</th>
                  <th>Last Active</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {workspace.enrollments.map((e) => {
                  const sec = workspace.sections.find((s) => s.id === e.course_section_id);
                  return (
                    <tr key={e.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{e.user.name}</div>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{e.user.email}</div>
                      </td>
                      <td className="mono" style={{ fontSize: 11.5 }}>
                        {e.user.sis_user_id ?? e.user.login_id}
                      </td>
                      <td>{sec?.name ?? "Default"}</td>
                      <td className="mono">
                        <strong>{e.grades?.current_score !== undefined && e.grades?.current_score !== null ? `${e.grades.current_score.toFixed(1)}%` : "—"}</strong>{" "}
                        {e.grades?.current_grade && <span className="badge">{e.grades.current_grade}</span>}
                      </td>
                      <td className="mono" style={{ color: "var(--text-secondary)" }}>
                        {e.total_activity_time ? `${(e.total_activity_time / 3600).toFixed(1)} hrs` : "—"}
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {e.last_activity_at ? new Date(e.last_activity_at).toLocaleDateString() : "—"}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            setComposeToIds([e.user_id]);
                            setComposeSubject(`${workspace.course.course_code} — Quick Note`);
                            setComposeOpen(true);
                          }}
                        >
                          <Mail size={12} /> Message
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {workspace.groups.length > 0 && (
            <div className="panel">
              <div className="panel-header">
                <strong>Student Groups ({workspace.groups.length})</strong>
              </div>
              <div className="panel-body grid-3">
                {workspace.groups.map((g) => (
                  <div
                    key={g.id}
                    style={{
                      padding: 10,
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-rail)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div className="row-between">
                      <strong>{g.name}</strong>
                      <span className="badge">{g.members_count}/{g.max_membership ?? "∞"}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
                      {g.member_ids
                        .map((id) => workspace.enrollments.find((e) => e.user_id === id)?.user.name ?? `#${id}`)
                        .join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "inbox" && (
        <div className="panel" style={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 420 }}>
          <div className="split-pane split-2" style={{ width: "100%" }}>
            <div className="pane">
              <div className="pane-head">
                <strong>Threads</strong>
                <button className="btn btn-sm btn-primary" onClick={() => setComposeOpen(true)}>
                  <Plus size={12} /> Compose
                </button>
              </div>
              <div className="pane-scroll stack" style={{ gap: 4 }}>
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedConvId(c.id)}
                    style={{
                      textAlign: "left",
                      padding: "9px 10px",
                      borderRadius: "var(--radius-sm)",
                      border: `1px solid ${activeConv?.id === c.id ? "var(--border-accent)" : "transparent"}`,
                      background: activeConv?.id === c.id ? "var(--bg-accent-soft)" : "transparent",
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ fontSize: 12.5 }}>{c.participants[0]?.name}</strong>
                      {c.workflow_state === "unread" && <span className="badge badge-accent">Unread</span>}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 2, fontWeight: 500 }}>{c.subject}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {c.last_message}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pane">
              {activeConv ? (
                <>
                  <div className="pane-head">
                    <div>
                      <strong>{activeConv.subject}</strong>
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {activeConv.participants.map((p) => p.name).join(", ")} · {activeConv.context_name}
                      </div>
                    </div>
                  </div>
                  <div className="pane-scroll stack" style={{ gap: 10 }}>
                    {activeConv.messages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          padding: "10px 12px",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--bg-rail)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <div className="row-between" style={{ marginBottom: 4 }}>
                          <strong style={{ fontSize: 12.5 }}>{m.author_name}</strong>
                          <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {new Date(m.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div style={{ fontSize: 13 }}>{m.body}</div>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={handleReply}
                    style={{
                      padding: 12,
                      borderTop: "1px solid var(--border-subtle)",
                      display: "flex",
                      gap: 8,
                    }}
                  >
                    <input
                      className="input"
                      placeholder="Write a reply..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary">
                      <Send size={13} /> Reply
                    </button>
                  </form>
                </>
              ) : (
                <div className="empty-state">Select a conversation</div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "announcements" && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row-between">
            <span className="field-hint">
              Post announcements to all sections or launch threaded discussions directly via <code>/discussion_topics</code>.
            </span>
            <div className="row">
              <button
                className="btn"
                onClick={() => {
                  setTopicIsAnn(false);
                  setTopicOpen(true);
                }}
              >
                <MessageCircle size={13} /> New Discussion
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setTopicIsAnn(true);
                  setTopicOpen(true);
                }}
              >
                <Megaphone size={13} /> Post Announcement
              </button>
            </div>
          </div>

          {workspace.discussions.map((d) => (
            <div key={d.id} className="panel">
              <div className="panel-header">
                <div className="row">
                  <span className={`badge ${d.is_announcement ? "badge-yellow" : "badge-accent"}`}>
                    {d.is_announcement ? "Announcement" : "Discussion"}
                  </span>
                  {d.pinned && <Pin size={13} style={{ color: "var(--om-cyan)" }} />}
                  <strong>{d.title}</strong>
                </div>
                <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  {d.author_name} · {new Date(d.posted_at).toLocaleDateString()} · {d.discussion_subentry_count} replies
                </span>
              </div>
              <div className="panel-body stack">
                <div className="prose" dangerouslySetInnerHTML={{ __html: d.message }} />
                {d.entries && d.entries.length > 0 && (
                  <div className="stack" style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10 }}>
                    {d.entries.map((ent) => (
                      <div key={ent.id} style={{ fontSize: 12.5 }}>
                        <strong>{ent.user_name}:</strong> {ent.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "analytics" && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="row-between panel" style={{ padding: "10px 14px" }}>
            <div className="row">
              <AlertTriangle size={15} style={{ color: "var(--om-red)" }} />
              <span>
                <strong>{workspace.analytics.filter((s) => s.risk_level === "at_risk").length} at-risk</strong> and{" "}
                <strong>{workspace.analytics.filter((s) => s.risk_level === "watch").length} watch-list</strong> students identified from Canvas tardiness &amp; page-view telemetry.
              </span>
            </div>
            <button className="btn btn-primary" onClick={openAtRiskMessage}>
              <Mail size={13} /> Batch Message Flagged Students
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Risk Status</th>
                  <th>Score</th>
                  <th>On Time</th>
                  <th>Late</th>
                  <th>Missing</th>
                  <th>Page Views</th>
                  <th>Participations</th>
                </tr>
              </thead>
              <tbody>
                {workspace.analytics.map((s) => (
                  <tr key={s.user_id}>
                    <td style={{ fontWeight: 500 }}>{s.student_name}</td>
                    <td>
                      <span
                        className={`badge ${
                          s.risk_level === "at_risk"
                            ? "badge-red"
                            : s.risk_level === "watch"
                              ? "badge-yellow"
                              : "badge-green"
                        }`}
                      >
                        {s.risk_level === "at_risk" ? "At Risk" : s.risk_level === "watch" ? "Watch" : "On Track"}
                      </span>
                    </td>
                    <td className="mono">{s.current_score !== null ? `${s.current_score.toFixed(1)}%` : "—"}</td>
                    <td className="mono" style={{ color: "var(--om-green)" }}>{s.tardiness_breakdown.on_time}</td>
                    <td className="mono" style={{ color: s.tardiness_breakdown.late ? "var(--om-yellow)" : "var(--text-muted)" }}>
                      {s.tardiness_breakdown.late}
                    </td>
                    <td className="mono" style={{ color: s.tardiness_breakdown.missing ? "var(--om-red)" : "var(--text-muted)" }}>
                      {s.tardiness_breakdown.missing}
                    </td>
                    <td className="mono">{s.page_views}</td>
                    <td className="mono">{s.participations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Compose Inbox Message Modal */}
      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Compose Canvas Inbox Message">
        <form className="stack" onSubmit={handleSendCompose}>
          <div className="field">
            <span className="field-label">Recipients ({composeToIds.length || workspace.enrollments.length} students)</span>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              {composeToIds.length > 0
                ? composeToIds.map((id) => workspace.enrollments.find((e) => e.user_id === id)?.user.name ?? `#${id}`).join(", ")
                : "All enrolled students in " + workspace.course.course_code}
            </div>
          </div>
          <label className="field">
            <span className="field-label">Subject</span>
            <input className="input" value={composeSubject} onChange={(e) => setComposeSubject(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Message</span>
            <textarea className="textarea" value={composeBody} onChange={(e) => setComposeBody(e.target.value)} required />
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setComposeOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary"><Send size={13} /> Send Message</button>
          </div>
        </form>
      </Modal>

      {/* Create Announcement / Discussion Modal */}
      <Modal
        open={topicOpen}
        onClose={() => setTopicOpen(false)}
        title={topicIsAnn ? "Post Course Announcement" : "Create Discussion Topic"}
      >
        <form className="stack" onSubmit={handleCreateTopic}>
          <label className="field">
            <span className="field-label">Title</span>
            <input className="input" value={topicTitle} onChange={(e) => setTopicTitle(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Body (HTML)</span>
            <textarea className="textarea" value={topicMsg} onChange={(e) => setTopicMsg(e.target.value)} required />
          </label>
          <label className="row" style={{ fontSize: 12.5 }}>
            <input type="checkbox" checked={topicPinned} onChange={(e) => setTopicPinned(e.target.checked)} />
            <span>Pin to top of course</span>
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setTopicOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Publish</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
