// src/components/layout/BottomNav.jsx
import React, { useContext, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { Flame, Calendar, TrendingUp, Settings, Plus, Square } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { getDisciplineMeta } from "@/utils/trainingConfig";

export default function BottomNav({ onQuickLog }) {
  const { activeSession } = useContext(AppContext);
  const [stoppingSession, setStoppingSession] = useState(false);

  useEffect(() => {
    const onStopping = (e) => setStoppingSession(!!e.detail);
    window.addEventListener("dailycycle:stopping-session", onStopping);
    return () =>
      window.removeEventListener("dailycycle:stopping-session", onStopping);
  }, []);

  useEffect(() => {
    if (!activeSession) setStoppingSession(false);
  }, [activeSession]);

  const isSessionVisualActive = !!activeSession && !stoppingSession;
  const showCenter = !!onQuickLog || !!activeSession;
  const activeMeta = activeSession
    ? getDisciplineMeta(activeSession.discipline)
    : null;
  const linkClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-medium transition-all duration-200 active:scale-95 ${
      isActive
        ? "text-indigo-600 dark:text-indigo-400 scale-105"
        : "text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200"
    }`;

  return (
    <nav
      style={{ transform: "translate3d(0, 0, 0)", WebkitTransform: "translate3d(0, 0, 0)" }}
      className="fixed bottom-[var(--nav-bottom)] left-0 right-0 mx-auto z-50 w-[calc(100%-24px)] max-w-md h-14 will-change-transform drop-shadow-xl"
    >
      {/* 3-piece punched-out background (Left pill + Center semicircular cutout + Right pill) */}
      <div className="pointer-events-none absolute inset-0 flex items-stretch">
        <div className="flex-1 h-full rounded-l-2xl bg-white/95 dark:bg-neutral-900/95 border border-r-0 border-slate-200/80 dark:border-neutral-800" />
        {showCenter ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 108 56"
            className="w-[108px] h-14 shrink-0"
          >
            <path
              d={
                isSessionVisualActive
                  ? "M 0 0 C 8 0, 12 1, 15 5 A 39 39 0 0 0 93 5 C 96 1, 100 0, 108 0 L 108 56 L 0 56 Z"
                  : "M 0 0 C 10 0, 14 5, 18 16 A 36 36 0 0 0 90 16 C 94 5, 98 0, 108 0 L 108 56 L 0 56 Z"
              }
              className="fill-white/95 dark:fill-neutral-900/95 transition-all duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            />
            <path
              d={
                isSessionVisualActive
                  ? "M 0 0.5 C 8 0.5, 12 1, 15 5 A 39 39 0 0 0 93 5 C 96 1, 100 0.5, 108 0.5"
                  : "M 0 0.5 C 10 0.5, 14 5, 18 16 A 36 36 0 0 0 90 16 C 94 5, 98 0.5, 108 0.5"
              }
              fill="none"
              strokeWidth="1"
              className="stroke-slate-200/80 dark:stroke-neutral-800 transition-all duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            />
            <path
              d="M 0 55.5 L 108 55.5"
              fill="none"
              strokeWidth="1"
              className="stroke-slate-200/80 dark:stroke-neutral-800"
            />
          </svg>
        ) : (
          <div className="w-4 h-full bg-white/95 dark:bg-neutral-900/95 border-y border-slate-200/80 dark:border-neutral-800" />
        )}
        <div className="flex-1 h-full rounded-r-2xl bg-white/95 dark:bg-neutral-900/95 border border-l-0 border-slate-200/80 dark:border-neutral-800" />
      </div>

      {/* Floating center bubble: + when idle, Stop when session active */}
      {showCenter && (
        <button
          type="button"
          onMouseEnter={() => {
            if (isSessionVisualActive) {
              window.dispatchEvent(
                new CustomEvent("dailycycle:hover-session", { detail: true })
              );
            }
          }}
          onMouseLeave={() => {
            if (isSessionVisualActive) {
              window.dispatchEvent(
                new CustomEvent("dailycycle:hover-session", { detail: false })
              );
            }
          }}
          onClick={() => {
            if (activeSession) {
              window.dispatchEvent(new CustomEvent("dailycycle:stop-session"));
            } else {
              onQuickLog?.();
            }
          }}
          aria-label={activeSession ? "Session stoppen" : "Training loggen"}
          style={
            isSessionVisualActive && activeMeta
              ? {
                  background: `linear-gradient(180deg, ${activeMeta.gradTo} 0%, ${activeMeta.gradTo} 42%, ${activeMeta.gradFrom} 100%)`,
                }
              : undefined
          }
          className={`absolute left-1/2 -translate-x-1/2 z-20 flex items-center justify-center rounded-full text-white hover:scale-105 active:scale-95 transition-all duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            isSessionVisualActive
              ? "-top-[22px] w-[54px] h-[54px]"
              : "-top-[8px] w-12 h-12 shadow-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 shadow-indigo-500/35"
          }`}
        >
          {isSessionVisualActive ? (
            <Square size={20} className="fill-current" />
          ) : (
            <Plus size={24} strokeWidth={2.5} />
          )}
        </button>
      )}

      {/* Nav items on equal grid */}
      <div
        className={`relative z-10 h-full px-1 grid items-center ${
          showCenter ? "grid-cols-5" : "grid-cols-4"
        }`}
      >
        <NavLink to="/" end className={linkClass}>
          <Flame size={19} />
          <span>Heute</span>
        </NavLink>

        <NavLink to="/calendar" className={linkClass}>
          <Calendar size={19} />
          <span>Kalender</span>
        </NavLink>

        {showCenter && <div aria-hidden="true" />}

        <NavLink to="/stats" className={linkClass}>
          <TrendingUp size={19} />
          <span>Stats</span>
        </NavLink>

        <NavLink to="/settings" className={linkClass}>
          <Settings size={19} />
          <span>Setup</span>
        </NavLink>
      </div>
    </nav>
  );
}
