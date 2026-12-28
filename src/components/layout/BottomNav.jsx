// src/components/layout/BottomNav.jsx
import React from "react";
import { NavLink } from "react-router-dom";
import { Flame, Calendar, TrendingUp, Settings, Plus } from "lucide-react";

export default function BottomNav({ onQuickLog }) {
  const linkClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-medium transition-all duration-200 active:scale-95 ${
      isActive
        ? "text-indigo-600 dark:text-indigo-400 scale-105"
        : "text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200"
    }`;

  return (
    <nav className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md rounded-2xl backdrop-blur-xl bg-white/85 dark:bg-neutral-900/90 border border-slate-200/80 dark:border-neutral-800 shadow-xl shadow-slate-900/10 dark:shadow-black/40 px-2 py-1.5 flex items-center justify-around">
      <NavLink to="/" end className={linkClass}>
        <Flame size={19} />
        <span>Heute</span>
      </NavLink>

      <NavLink to="/calendar" className={linkClass}>
        <Calendar size={19} />
        <span>Kalender</span>
      </NavLink>

      {onQuickLog && (
        <button
          type="button"
          onClick={onQuickLog}
          aria-label="Training loggen"
          className="flex items-center justify-center w-11 h-11 -my-2 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-lg shadow-indigo-500/35 hover:scale-105 active:scale-95 transition-transform shrink-0"
        >
          <Plus size={22} />
        </button>
      )}

      <NavLink to="/stats" className={linkClass}>
        <TrendingUp size={19} />
        <span>Stats</span>
      </NavLink>

      <NavLink to="/settings" className={linkClass}>
        <Settings size={19} />
        <span>Setup</span>
      </NavLink>
    </nav>
  );
}
