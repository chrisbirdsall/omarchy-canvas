import React from "react";
import { AppProvider, useApp } from "./store/AppContext";
import { AppShell } from "./components/Layout/AppShell";
import { CommandPalette } from "./components/Layout/CommandPalette";
import { ProfileManagerModal } from "./components/Setup/ProfileManagerModal";
import { ToastStack } from "./components/Common/ToastStack";
import { DashboardView } from "./views/DashboardView";
import { SpeedGraderView } from "./views/SpeedGraderView";
import { GradebookView } from "./views/GradebookView";
import { CourseArchitectureView } from "./views/CourseArchitectureView";
import { BulkToolsView } from "./views/BulkToolsView";
import { StudentsCommView } from "./views/StudentsCommView";
import { QuizzesRubricsView } from "./views/QuizzesRubricsView";
import { ApiExplorerView } from "./views/ApiExplorerView";

const ActiveViewRouter: React.FC = () => {
  const { activeView, loading, workspace } = useApp();

  if (loading && !workspace) {
    return (
      <div className="view-scroll">
        <div className="empty-state">Loading Canvas workspace…</div>
      </div>
    );
  }

  switch (activeView) {
    case "dashboard":
      return <DashboardView />;
    case "speedgrader":
      return <SpeedGraderView />;
    case "gradebook":
      return <GradebookView />;
    case "architecture":
      return <CourseArchitectureView />;
    case "bulk":
      return <BulkToolsView />;
    case "students":
      return <StudentsCommView />;
    case "assessments":
      return <QuizzesRubricsView />;
    case "explorer":
      return <ApiExplorerView />;
  }
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppShell>
        <ActiveViewRouter />
      </AppShell>
      <CommandPalette />
      <ProfileManagerModal />
      <ToastStack />
    </AppProvider>
  );
};

export default App;
