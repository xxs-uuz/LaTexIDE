import { lazy, Suspense } from "react";
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";

import { isBackendReady } from "@/utils/runtime";

const EnvironmentSetupPage = lazy(() => import("@/pages/EnvironmentSetupPage"));
const ProjectWorkbenchPage = lazy(() => import("@/pages/ProjectWorkbenchPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));
const WelcomeWorkbenchPage = lazy(() => import("@/pages/WelcomeWorkbenchPage"));

function RouteLoadingFallback() {
  return <div className="flex min-h-screen items-center justify-center bg-[#1e1e1e] text-sm text-[#d4d4d4]">正在加载工作台...</div>;
}

export default function App() {
  const Router = typeof window !== "undefined" && window.location.protocol === "file:" ? HashRouter : BrowserRouter;
  const backendReady = isBackendReady();

  return (
    <Router>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={backendReady ? <WelcomeWorkbenchPage /> : <Navigate to="/setup" replace />} />
          <Route path="/setup" element={<EnvironmentSetupPage />} />
          <Route path="/settings" element={<Navigate to="/settings/view" replace />} />
          <Route path="/settings/:section" element={<SettingsPage />} />
          <Route path="/projects/:projectId" element={backendReady ? <Navigate to="edit" replace /> : <Navigate to="/setup" replace />} />
          <Route path="/projects/:projectId/:view" element={backendReady ? <ProjectWorkbenchPage /> : <Navigate to="/setup" replace />} />
          <Route path="*" element={<Navigate to={backendReady ? "/" : "/setup"} replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}
