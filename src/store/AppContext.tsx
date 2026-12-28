import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CanvasService } from "../lib/canvasService";
import { applyOmarchyTheme, OMARCHY_PRESET_THEMES } from "../lib/omarchyThemes";
import {
  getSystemOmarchyTheme,
  listProfilesNative,
  subscribeOmarchyTheme,
} from "../lib/tauri";
import type {
  AppView,
  CanvasProfileView,
  CanvasRateLimit,
  Conversation,
  Course,
  CourseWorkspaceData,
  OmarchyTheme,
} from "../types/canvas";

export interface ToastItem {
  id: number;
  kind: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  service: CanvasService;
  profiles: CanvasProfileView[];
  activeProfileId: string | null; // null => Demo Mode
  activeProfile: CanvasProfileView | null;
  selectProfile: (profileId: string | null) => Promise<void>;
  refreshProfiles: () => Promise<void>;

  courses: Course[];
  activeCourseId: number | null;
  workspace: CourseWorkspaceData | null;
  conversations: Conversation[];
  loading: boolean;
  selectCourse: (courseId: number) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  refreshConversations: () => Promise<void>;

  activeView: AppView;
  setActiveView: (view: AppView) => void;
  speedGraderAssignmentId: number | null;
  openSpeedGrader: (assignmentId?: number) => void;

  theme: OmarchyTheme;
  setTheme: (theme: OmarchyTheme) => void;
  cycleTheme: () => void;

  rateLimit: CanvasRateLimit | null;
  toasts: ToastItem[];
  notify: (message: string, kind?: ToastItem["kind"]) => void;
  dismissToast: (id: number) => void;

  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  profileModalOpen: boolean;
  setProfileModalOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [rateLimit, setRateLimit] = useState<CanvasRateLimit | null>(null);
  const serviceRef = useRef<CanvasService | null>(null);
  if (!serviceRef.current) {
    serviceRef.current = new CanvasService((limit) => setRateLimit(limit));
  }
  const service = serviceRef.current;

  const [profiles, setProfiles] = useState<CanvasProfileView[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<number | null>(null);
  const [workspace, setWorkspace] = useState<CourseWorkspaceData | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [activeView, setActiveView] = useState<AppView>("dashboard");
  const [speedGraderAssignmentId, setSpeedGraderAssignmentId] = useState<number | null>(null);
  const [theme, setThemeState] = useState<OmarchyTheme>(OMARCHY_PRESET_THEMES[0]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const notify = useCallback((message: string, kind: ToastItem["kind"] = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setTheme = useCallback((next: OmarchyTheme) => {
    setThemeState(next);
    applyOmarchyTheme(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const idx = OMARCHY_PRESET_THEMES.findIndex((t) => t.name === current.name);
      const next = OMARCHY_PRESET_THEMES[(idx + 1) % OMARCHY_PRESET_THEMES.length];
      applyOmarchyTheme(next);
      notify(`Theme switched to ${next.name}`, "info");
      return next;
    });
  }, [notify]);

  // Initial Omarchy colors.toml load + live watcher subscription
  useEffect(() => {
    applyOmarchyTheme(OMARCHY_PRESET_THEMES[0]);
    let unsub: (() => void) | null = null;
    (async () => {
      const systemTheme = await getSystemOmarchyTheme();
      if (systemTheme) {
        setThemeState(systemTheme);
        applyOmarchyTheme(systemTheme);
      }
      unsub = await subscribeOmarchyTheme((next) => {
        setThemeState(next);
        applyOmarchyTheme(next);
        notify(`Synced Omarchy theme: ${next.name}`, "info");
      });
    })();
    return () => {
      unsub?.();
    };
  }, [notify]);

  const refreshProfiles = useCallback(async () => {
    try {
      const list = await listProfilesNative();
      setProfiles(list);
    } catch {
      setProfiles([]);
    }
  }, []);

  const loadForProfile = useCallback(
    async (profileId: string | null, preferredCourseId?: number | null) => {
      setLoading(true);
      try {
        const [courseList, convList] = await Promise.all([
          service.listCourses(profileId),
          service.listConversations(profileId),
        ]);
        setCourses(courseList);
        setConversations(convList);

        const targetCourse =
          courseList.find((c) => c.id === preferredCourseId)?.id ?? courseList[0]?.id ?? null;
        setActiveCourseId(targetCourse);

        if (targetCourse !== null) {
          const ws = await service.loadCourseWorkspace(profileId, targetCourse);
          setWorkspace(ws);
        } else {
          setWorkspace(null);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), "error");
      } finally {
        setLoading(false);
      }
    },
    [notify, service]
  );

  // Initial bootstrap
  useEffect(() => {
    refreshProfiles();
    loadForProfile(null);
  }, [loadForProfile, refreshProfiles]);

  const selectProfile = useCallback(
    async (profileId: string | null) => {
      setActiveProfileId(profileId);
      await loadForProfile(profileId, null);
      notify(
        profileId ? "Connected to live Canvas profile" : "Switched to Demo Sandbox Mode",
        "success"
      );
    },
    [loadForProfile, notify]
  );

  const selectCourse = useCallback(
    async (courseId: number) => {
      setActiveCourseId(courseId);
      setLoading(true);
      try {
        const ws = await service.loadCourseWorkspace(activeProfileId, courseId);
        setWorkspace(ws);
        setSpeedGraderAssignmentId(null);
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), "error");
      } finally {
        setLoading(false);
      }
    },
    [activeProfileId, notify, service]
  );

  const refreshWorkspace = useCallback(async () => {
    if (activeCourseId === null) return;
    try {
      const [courseList, ws] = await Promise.all([
        service.listCourses(activeProfileId),
        service.loadCourseWorkspace(activeProfileId, activeCourseId),
      ]);
      setCourses(courseList);
      setWorkspace(ws);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    }
  }, [activeCourseId, activeProfileId, notify, service]);

  const refreshConversations = useCallback(async () => {
    try {
      const list = await service.listConversations(activeProfileId);
      setConversations(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    }
  }, [activeProfileId, notify, service]);

  const openSpeedGrader = useCallback((assignmentId?: number) => {
    if (assignmentId !== undefined) {
      setSpeedGraderAssignmentId(assignmentId);
    }
    setActiveView("speedgrader");
  }, []);

  // Global keyboard shortcuts (Omarchy keyboard-first ergonomics)
  useEffect(() => {
    let chordPrefix: string | null = null;
    let chordTimer: number | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        cycleTheme();
        return;
      }

      if (e.key === "Escape") {
        setCommandPaletteOpen(false);
        return;
      }

      if (isEditing || e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (chordPrefix === "g") {
        chordPrefix = null;
        if (chordTimer) window.clearTimeout(chordTimer);
        const map: Record<string, AppView> = {
          d: "dashboard",
          s: "speedgrader",
          g: "gradebook",
          c: "architecture",
          b: "bulk",
          u: "students",
          q: "assessments",
          a: "explorer",
        };
        if (map[key]) {
          e.preventDefault();
          setActiveView(map[key]);
        }
        return;
      }

      if (key === "g") {
        chordPrefix = "g";
        if (chordTimer) window.clearTimeout(chordTimer);
        chordTimer = window.setTimeout(() => {
          chordPrefix = null;
        }, 700);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cycleTheme]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [activeProfileId, profiles]
  );

  const value: AppContextValue = {
    service,
    profiles,
    activeProfileId,
    activeProfile,
    selectProfile,
    refreshProfiles,
    courses,
    activeCourseId,
    workspace,
    conversations,
    loading,
    selectCourse,
    refreshWorkspace,
    refreshConversations,
    activeView,
    setActiveView,
    speedGraderAssignmentId,
    openSpeedGrader,
    theme,
    setTheme,
    cycleTheme,
    rateLimit,
    toasts,
    notify,
    dismissToast,
    commandPaletteOpen,
    setCommandPaletteOpen,
    profileModalOpen,
    setProfileModalOpen,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
