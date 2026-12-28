import React from "react";
import {
  Activity,
  BookOpen,
  CalendarRange,
  CheckSquare,
  ChevronRight,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Palette,
  RefreshCw,
  Search,
  Terminal,
  Users,
  Wand2,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import type { AppView } from "../../types/canvas";

const NAV_ITEMS: { view: AppView; label: string; shortcut: string; icon: React.ReactNode }[] = [
  { view: "dashboard", label: "Dashboard", shortcut: "G D", icon: <LayoutDashboard size={15} /> },
  { view: "speedgrader", label: "SpeedGrader", shortcut: "G S", icon: <CheckSquare size={15} /> },
  { view: "gradebook", label: "Gradebook", shortcut: "G G", icon: <FileSpreadsheet size={15} /> },
  { view: "architecture", label: "Course Builder", shortcut: "G C", icon: <BookOpen size={15} /> },
  { view: "bulk", label: "Bulk Power Tools", shortcut: "G B", icon: <Wand2 size={15} /> },
  { view: "students", label: "Students & Inbox", shortcut: "G U", icon: <Users size={15} /> },
  { view: "assessments", label: "Quizzes & Rubrics", shortcut: "G Q", icon: <CalendarRange size={15} /> },
  { view: "explorer", label: "Canvas API Console", shortcut: "G A", icon: <Terminal size={15} /> },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    courses,
    activeCourseId,
    workspace,
    selectCourse,
    activeView,
    setActiveView,
    activeProfile,
    activeProfileId,
    setProfileModalOpen,
    setCommandPaletteOpen,
    theme,
    cycleTheme,
    rateLimit,
    refreshWorkspace,
    conversations,
  } = useApp();

  const totalUngraded = workspace
    ? workspace.assignments.reduce((sum, a) => sum + (a.needs_grading_count ?? 0), 0)
    : 0;
  const unreadInbox = conversations.filter((c) => c.workflow_state === "unread").length;

  const currentNav = NAV_ITEMS.find((n) => n.view === activeView);

  return (
    <div className="app-shell">
      <aside className="app-rail">
        <div className="rail-brand">
          <div className="brand-mark">
            <div className="brand-glyph">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M17.5 7.5A7.5 7.5 0 1 0 17.5 16.5"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="12" r="2.6" fill="var(--om-yellow)" />
              </svg>
            </div>
            <span>Omarchy Canvas</span>
          </div>
          <span className="badge" style={{ fontSize: 10 }}>v0.1</span>
        </div>

        <div className="rail-section">
          <div className="rail-label">
            <span>Workspace</span>
            <kbd>G + key</kbd>
          </div>
          <nav className="rail-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const badge =
                item.view === "speedgrader" && totalUngraded > 0
                  ? totalUngraded
                  : item.view === "students" && unreadInbox > 0
                    ? unreadInbox
                    : null;
              return (
                <button
                  key={item.view}
                  className={`nav-item ${activeView === item.view ? "active" : ""}`}
                  onClick={() => setActiveView(item.view)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {badge !== null ? (
                    <span className="nav-badge">{badge}</span>
                  ) : (
                    <kbd className="nav-shortcut">{item.shortcut}</kbd>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rail-section" style={{ paddingBottom: 4 }}>
          <div className="rail-label">
            <span>My Courses ({courses.length})</span>
          </div>
        </div>
        <div className="course-list">
          {courses.map((course) => {
            const isActive = course.id === activeCourseId;
            return (
              <button
                key={course.id}
                className={`course-pill ${isActive ? "active" : ""}`}
                onClick={() => selectCourse(course.id)}
              >
                <div className="course-pill-top">
                  <span className="course-code">{course.course_code}</span>
                  {course.needs_grading_count ? (
                    <span className="badge badge-yellow">{course.needs_grading_count}</span>
                  ) : course.workflow_state === "unpublished" ? (
                    <span className="badge">Draft</span>
                  ) : (
                    <span className="badge badge-green">Live</span>
                  )}
                </div>
                <div className="course-title">{course.name}</div>
              </button>
            );
          })}
        </div>

        <div className="rail-footer">
          <button
            className="btn"
            style={{ width: "100%", justifyContent: "space-between" }}
            onClick={() => setProfileModalOpen(true)}
          >
            <span className="row" style={{ overflow: "hidden" }}>
              <KeyRound size={13} style={{ color: activeProfileId ? "var(--om-green)" : "var(--om-yellow)", flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                {activeProfile ? activeProfile.name : "Demo Sandbox"}
              </span>
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
              Switch
            </span>
          </button>
        </div>
      </aside>

      <header className="app-topbar">
        <div className="topbar-left">
          <div className="topbar-crumb">
            <span className="mono" style={{ color: "var(--om-accent)", fontWeight: 600 }}>
              {workspace?.course.course_code ?? "ALL"}
            </span>
            <ChevronRight size={14} style={{ color: "var(--text-muted)" }} />
            <span style={{ fontWeight: 600 }}>{currentNav?.label ?? "Workspace"}</span>
            {workspace?.course.term?.name && (
              <span className="badge" style={{ marginLeft: 4 }}>
                {workspace.course.term.name}
              </span>
            )}
          </div>
        </div>

        <div className="topbar-right">
          <button className="cmd-trigger" onClick={() => setCommandPaletteOpen(true)}>
            <Search size={13} />
            <span>Search or jump...</span>
            <kbd>Ctrl+K</kbd>
          </button>
          <button
            className="btn btn-icon"
            onClick={cycleTheme}
            title={`Omarchy Theme: ${theme.name} (Ctrl+Shift+T to cycle)`}
          >
            <Palette size={14} />
          </button>
          <button
            className="btn btn-icon"
            onClick={() => refreshWorkspace()}
            title="Sync active course from Canvas API"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="app-status">
        <div className="status-group">
          <span className="status-item">
            <span className={`status-dot ${activeProfileId ? "" : "demo"}`} />
            {activeProfile ? `${activeProfile.base_url.replace(/^https?:\/\//, "")}` : "DEMO SANDBOX (safe local state)"}
          </span>
          {rateLimit && (
            <span className="status-item">
              <Activity size={11} />
              Canvas Quota: {rateLimit.remaining !== null ? `${rateLimit.remaining.toFixed(0)}/700` : "ok"} · {rateLimit.elapsed_ms}ms
            </span>
          )}
        </div>
        <div className="status-group">
          <span className="status-item">
            Theme: <strong style={{ color: "var(--text-secondary)" }}>{theme.name}</strong> ({theme.source === "omarchy" ? "live colors.toml" : "preset"})
          </span>
          <span className="status-item">
            <kbd>Ctrl+K</kbd> Palette · <kbd>Ctrl+Shift+T</kbd> Theme
          </span>
        </div>
      </footer>
    </div>
  );
};
