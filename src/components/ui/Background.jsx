// src/components/ui/Background.jsx
import React, { useMemo } from "react";
import { useLocation } from "react-router-dom";

export default function Background() {
  const { pathname } = useLocation();

  const isLoggedIn = useMemo(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "null");
      return !!u?.token;
    } catch {
      return false;
    }
  }, []);

  const isLoginLikePath =
    pathname === "/" ||
    pathname === "/auth" ||
    pathname === "/login" ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/login/");

  const showLoginBg = !isLoggedIn && isLoginLikePath;

  return (
    <div
      className="
        fixed inset-0 z-[-1] w-screen h-screen min-h-screen
        bg-slate-50 dark:bg-neutral-950
        transition-colors duration-300 overflow-hidden
      "
    >
      {/* Subtle athletic ambient glow */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-indigo-500/15 dark:bg-indigo-500/15 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-32 w-96 h-96 rounded-full bg-cyan-500/10 dark:bg-violet-500/15 blur-3xl" />

      {showLoginBg && (
        <div id="bg-wrap" className="fixed inset-0 z-[-1] bg-neutral-950">
          <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="Gradient1" cx="50%" cy="50%" fx="0%" fy="50%" r=".6">
                <animate attributeName="fx" dur="32s" values="0%;3%;0%" repeatCount="indefinite" />
                <stop offset="0%" stopColor="rgba(16,185,129,0.6)" />
                <stop offset="100%" stopColor="rgba(16,185,129,0)" />
              </radialGradient>
              <radialGradient id="Gradient2" cx="50%" cy="50%" fx="3%" fy="50%" r=".6">
                <animate attributeName="fx" dur="25s" values="0%;3%;0%" repeatCount="indefinite" />
                <stop offset="0%" stopColor="rgba(139,92,246,0.5)" />
                <stop offset="100%" stopColor="rgba(139,92,246,0)" />
              </radialGradient>
            </defs>
            <rect x="10%" y="5%" width="100%" height="100%" fill="url(#Gradient1)" transform="rotate(320 50 50)">
              <animate attributeName="x" dur="22s" values="20%;0%;20%" repeatCount="indefinite" />
              <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="20s" repeatCount="indefinite" />
            </rect>
            <rect x="-5%" y="30%" width="100%" height="100%" fill="url(#Gradient2)" transform="rotate(250 50 50)">
              <animate attributeName="x" dur="26s" values="-20%;0%;-20%" repeatCount="indefinite" />
              <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="18s" repeatCount="indefinite" />
            </rect>
          </svg>
        </div>
      )}
    </div>
  );
}
