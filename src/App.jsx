// src/App.jsx
import React, { useContext, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import toast, { Toaster, useToasterStore } from "react-hot-toast";
import { AppProvider } from "./context/AppContext";
import { AuthContext } from "./context/AuthContext";

import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";
import CalendarPage from "./pages/CalendarPage";
import StatsPage from "./pages/StatsPage";
import SettingsPage from "./pages/SettingsPage";
import ActiveSessionBar from "./components/gym/ActiveSessionBar";

function ToastAutoCleaner() {
  const { toasts } = useToasterStore();

  useEffect(() => {
    const timers = [];
    for (const t of toasts) {
      if (t.duration === Infinity) continue;
      const ms = (typeof t.duration === "number" ? t.duration : 2400) + 450;
      const elapsed = Date.now() - (t.createdAt || Date.now());
      const remaining = Math.max(150, ms - elapsed);
      timers.push(setTimeout(() => toast.remove(t.id), remaining));
    }
    return () => timers.forEach(clearTimeout);
  }, [toasts]);

  return null;
}

export default function App() {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  
  if (!user) {
    return <LoginPage />;
  }

  return (
    <AppProvider>

      <div key={location.pathname} className="animate-page-enter">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/statistics" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </div>

      <ActiveSessionBar />
      <ToastAutoCleaner />
      <Toaster
        position="top-center"
        containerStyle={{
          top: "max(12px, env(safe-area-inset-top))",
        }}
        toastOptions={{
          duration: 2400,
          className:
            "!rounded-2xl !px-4 !py-2.5 !text-xs !font-semibold !backdrop-blur-xl !bg-white/90 dark:!bg-neutral-900/90 !text-slate-900 dark:!text-white !border !border-slate-200/80 dark:!border-neutral-800 !shadow-xl !shadow-indigo-500/15",
          success: {
            iconTheme: {
              primary: "#6366f1",
              secondary: "#ffffff",
            },
          },
          error: {
            iconTheme: {
              primary: "#f43f5e",
              secondary: "#ffffff",
            },
          },
        }}
      />

    </AppProvider>
  );
}