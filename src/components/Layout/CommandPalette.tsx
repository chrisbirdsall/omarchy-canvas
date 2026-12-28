import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarRange,
  CheckSquare,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Palette,
  Search,
  Terminal,
  Users,
  Wand2,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import { OMARCHY_PRESET_THEMES } from "../../lib/omarchyThemes";

interface PaletteCommand {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    courses,
    workspace,
    selectCourse,
    setActiveView,
    openSpeedGrader,
    setTheme,
    setProfileModalOpen,
  } = useApp();

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [commandPaletteOpen]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const items: PaletteCommand[] = [
      { id: "nav-dash", group: "Views", label: "Go to Instructor Dashboard", hint: "G D", icon: <LayoutDashboard size={14} />, run: () => setActiveView("dashboard") },
      { id: "nav-sg", group: "Views", label: "Go to SpeedGrader (Keyboard Grading)", hint: "G S", icon: <CheckSquare size={14} />, run: () => setActiveView("speedgrader") },
      { id: "nav-gb", group: "Views", label: "Go to Spreadsheet Gradebook", hint: "G G", icon: <FileSpreadsheet size={14} />, run: () => setActiveView("gradebook") },
      { id: "nav-arch", group: "Views", label: "Go to Course Architecture (Modules, Pages, Files)", hint: "G C", icon: <BookOpen size={14} />, run: () => setActiveView("architecture") },
      { id: "nav-bulk", group: "Views", label: "Go to Bulk Power Tools (Date Shifter & Batch Publish)", hint: "G B", icon: <Wand2 size={14} />, run: () => setActiveView("bulk") },
      { id: "nav-stu", group: "Views", label: "Go to Students, Inbox & Analytics", hint: "G U", icon: <Users size={14} />, run: () => setActiveView("students") },
      { id: "nav-ass", group: "Views", label: "Go to Quizzes, Rubrics, Outcomes & Calendar", hint: "G Q", icon: <CalendarRange size={14} />, run: () => setActiveView("assessments") },
      { id: "nav-api", group: "Views", label: "Go to Raw Canvas REST & GraphQL Explorer", hint: "G A", icon: <Terminal size={14} />, run: () => setActiveView("explorer") },
      { id: "act-prof", group: "Settings", label: "Manage Canvas Profiles & Personal Access Tokens", icon: <KeyRound size={14} />, run: () => setProfileModalOpen(true) },
    ];

    for (const c of courses) {
      items.push({
        id: `course-${c.id}`,
        group: "Switch Course",
        label: `${c.course_code} — ${c.name}`,
        hint: c.term?.name,
        icon: <BookOpen size={14} />,
        run: () => selectCourse(c.id),
      });
    }

    if (workspace) {
      for (const a of workspace.assignments) {
        items.push({
          id: `grade-${a.id}`,
          group: "Grade Assignment",
          label: `SpeedGrade: ${a.name}`,
          hint: a.needs_grading_count ? `${a.needs_grading_count} ungraded` : `${a.points_possible} pts`,
          icon: <CheckSquare size={14} />,
          run: () => openSpeedGrader(a.id),
        });
      }
    }

    for (const t of OMARCHY_PRESET_THEMES) {
      items.push({
        id: `theme-${t.name}`,
        group: "Omarchy Theme",
        label: `Switch Theme: ${t.name}`,
        hint: t.is_light ? "Light" : "Dark",
        icon: <Palette size={14} />,
        run: () => setTheme(t),
      });
    }

    return items;
  }, [courses, openSpeedGrader, selectCourse, setActiveView, setProfileModalOpen, setTheme, workspace]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 14);
    return commands
      .filter((c) => `${c.group} ${c.label} ${c.hint ?? ""}`.toLowerCase().includes(q))
      .slice(0, 16);
  }, [commands, query]);

  if (!commandPaletteOpen) return null;

  const execute = (cmd: PaletteCommand) => {
    setCommandPaletteOpen(false);
    cmd.run();
  };

  return (
    <div className="modal-backdrop" onMouseDown={() => setCommandPaletteOpen(false)}>
      <div className="palette-card" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input-wrap">
          <Search size={16} style={{ color: "var(--text-muted)" }} />
          <input
            ref={inputRef}
            className="palette-input"
            placeholder="Jump to course, assignment, SpeedGrader, theme, or Canvas API..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter" && filtered[selectedIdx]) {
                e.preventDefault();
                execute(filtered[selectedIdx]);
              }
            }}
          />
          <kbd>ESC</kbd>
        </div>
        <div className="palette-results">
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              No matching commands
            </div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                className={`palette-item ${idx === selectedIdx ? "selected" : ""}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => execute(cmd)}
              >
                <div className="row" style={{ minWidth: 0 }}>
                  <span style={{ color: "var(--om-accent)", display: "flex" }}>{cmd.icon}</span>
                  <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 96 }}>{cmd.group}</span>
                  <span style={{ color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {cmd.label}
                  </span>
                </div>
                {cmd.hint && <kbd>{cmd.hint}</kbd>}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
