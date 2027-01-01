// src/App.jsx
import React, { Suspense, lazy, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Routes, Route, useLocation } from "react-router-dom";
import toast, { Toaster, useToasterStore } from "react-hot-toast";
import { WifiOff, RefreshCw } from "lucide-react";
import { AppContext, AppProvider } from "./context/AppContext";
import { AuthContext } from "./context/AuthContext";

import HomePage from "./pages/HomePage";
const LoginPage = lazy(() => import("./pages/LoginPage"));
const CalendarPage = lazy(() => import("./pages/CalendarPage"));
const StatsPage = lazy(() => import("./pages/StatsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
import ActiveSessionBar from "./components/gym/ActiveSessionBar";
import BottomNav from "./components/layout/BottomNav";
import Background from "./components/ui/Background";
import PRCelebrationLayer from "./components/ui/PRCelebrationLayer";
import HabitIntensityModal from "./components/habits/HabitIntensityModal";

function OfflineSyncBadge() {
  const { isOnline, pendingSyncCount, isSyncing, flushOfflineQueue } =
    useContext(AppContext);

  if (isOnline && pendingSyncCount === 0 && !isSyncing) return null;

  return (
    <div className="sticky top-[env(safe-area-inset-top)] z-40 w-full max-w-3xl mx-auto px-4 pt-0 pb-1.5">
      <button
        type="button"
        onClick={() => {
          if (isOnline && pendingSyncCount > 0 && !isSyncing) {
            flushOfflineQueue();
          }
        }}
        className={`w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-semibold backdrop-blur-xl border shadow-sm transition-all ${
          !isOnline
            ? "bg-amber-50/95 dark:bg-amber-950/90 border-amber-500/30 text-amber-700 dark:text-amber-200"
            : "bg-indigo-50/95 dark:bg-indigo-950/90 border-indigo-500/30 text-indigo-700 dark:text-indigo-200 active:opacity-80"
        }`}
      >
        {!isOnline ? (
          <>
            <WifiOff size={12} />
            <span>
              Offline{pendingSyncCount > 0 ? ` · ${pendingSyncCount} ausstehend` : ""}
            </span>
          </>
        ) : (
          <>
            <RefreshCw size={12} className={isSyncing ? "animate-spin" : ""} />
            <span>
              {isSyncing
                ? "Synchronisiere…"
                : `${pendingSyncCount} ausstehend · Tippen zum Synchronisieren`}
            </span>
          </>
        )}
      </button>
    </div>
  );
}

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

const TAB_ORDER = {
  "/": 0,
  "/calendar": 1,
  "/stats": 2,
  "/statistics": 2,
  "/settings": 3,
};

export default function App() {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  const scrollRef = useRef(null);
  const prevTabRef = useRef(TAB_ORDER[location.pathname] ?? 0);
  const [navDir, setNavDir] = useState("right");
  const [showQuickLog, setShowQuickLog] = useState(false);

  useEffect(() => {
    const nextIdx = TAB_ORDER[location.pathname] ?? 0;
    if (nextIdx !== prevTabRef.current) {
      setNavDir(nextIdx > prevTabRef.current ? "right" : "left");
      prevTabRef.current = nextIdx;
    }
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);
  
  if (!user) {
    return (
      <div className="h-[100dvh] w-full overflow-y-auto overflow-x-hidden">
        <Suspense fallback={null}>
          <LoginPage />
        </Suspense>
      </div>
    );
  }

  return (
    <AppProvider>
      <Background />

      <div
        ref={scrollRef}
        id="app-scroll"
        className="fixed inset-0 z-10 w-full h-[100lvh] overflow-y-auto overflow-x-hidden overscroll-y-contain pt-[env(safe-area-inset-top)]"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <OfflineSyncBadge />
        <div
          key={location.pathname}
          className={navDir === "left" ? "animate-page-left" : "animate-page-right"}
        >
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/stats" element={<StatsPage />} />
              <Route path="/statistics" element={<StatsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </Suspense>
        </div>
      </div>

      <ActiveSessionBar />
      <PRCelebrationLayer />
      <BottomNav onQuickLog={() => setShowQuickLog(true)} />
      <HabitIntensityModal
        isOpen={showQuickLog}
        habit={null}
        onClose={() => setShowQuickLog(false)}
      />
      <ToastAutoCleaner />
      {typeof document !== "undefined" &&
        createPortal(
          <Toaster
            position="top-center"
            containerStyle={{
              top: "max(20px, calc(env(safe-area-inset-top) + 14px))",
              zIndex: 999999,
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
          />,
          document.body
        )}

    </AppProvider>
  );
}