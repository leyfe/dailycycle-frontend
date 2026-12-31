// src/pages/LoginPage.jsx
import React, { useState, useContext } from "react";
import { Input, Button } from "@nextui-org/react";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { AuthContext } from "../context/AuthContext";

const LOGIN_INPUT_CLASSNAMES = {
  inputWrapper:
    "h-11 min-h-11 rounded-xl border border-white/10 bg-white/[0.04] shadow-none data-[hover=true]:border-white/20 group-data-[focus=true]:border-indigo-400/80 group-data-[focus=true]:ring-2 group-data-[focus=true]:ring-indigo-500/20 transition-all",
  input: "text-sm font-medium text-white placeholder:text-neutral-500",
};

export default function LoginPage() {
  const { login, register } = useContext(AuthContext);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [mode, setMode] = useState("login");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") await login(email, password);
      else await register(email, password);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="dark relative min-h-[100dvh] w-full flex items-center justify-center px-5 py-10 bg-neutral-950 text-white overflow-hidden">
      {/* Animierter Aurora-Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-24 w-80 h-80 rounded-full bg-indigo-600/25 blur-3xl animate-float-orb" />
        <div className="absolute top-1/3 -right-28 w-96 h-96 rounded-full bg-violet-600/20 blur-3xl animate-float-orb-reverse" />
        <div
          className="absolute -bottom-32 left-1/4 w-80 h-80 rounded-full bg-cyan-500/15 blur-3xl animate-float-orb"
          style={{ animationDelay: "-5s" }}
        />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.7) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      {/* Glass-Card */}
      <div className="relative z-10 w-full max-w-sm rounded-3xl p-6 sm:p-7 backdrop-blur-2xl bg-neutral-900/75 border border-white/10 shadow-2xl shadow-black/60 space-y-6 animate-pop">
        {/* Brand Logo & Title */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3.5">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 blur-lg opacity-45"
            />
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 64 64"
              fill="none"
              className="relative w-14 h-14 drop-shadow-lg"
            >
              <defs>
                <linearGradient id="dc-bg" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#0f172a" />
                  <stop offset="100%" stopColor="#1e1b4b" />
                </linearGradient>
                <linearGradient id="dc-glow" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="50%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#dc-bg)" stroke="url(#dc-glow)" strokeWidth="2.5" />
              <circle cx="32" cy="32" r="18" fill="url(#dc-glow)" fillOpacity="0.18" />
              <rect x="28.5" y="16" width="7" height="32" rx="3.5" fill="url(#dc-glow)" />
              <rect x="16" y="28.5" width="32" height="7" rx="3.5" fill="url(#dc-glow)" />
              <rect x="30.5" y="19" width="3" height="26" rx="1.5" fill="#ffffff" fillOpacity="0.85" />
              <rect x="19" y="30.5" width="26" height="3" rx="1.5" fill="#ffffff" fillOpacity="0.85" />
            </svg>
          </div>

          <h1 className="text-xl font-extrabold tracking-tight text-white">
            DailyCycle
          </h1>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
          {[
            { key: "login", label: "Anmelden" },
            { key: "register", label: "Registrieren" },
          ].map((tab) => {
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMode(tab.key)}
                className={`h-8 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/30"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            type="email"
            aria-label="E-Mail"
            placeholder="E-Mail"
            variant="bordered"
            required
            value={email}
            onValueChange={setEmail}
            startContent={<Mail size={15} className="text-neutral-400 shrink-0" />}
            classNames={LOGIN_INPUT_CLASSNAMES}
          />

          <Input
            type={showPw ? "text" : "password"}
            aria-label="Passwort"
            placeholder="Passwort"
            variant="bordered"
            required
            value={password}
            onValueChange={setPassword}
            startContent={<Lock size={15} className="text-neutral-400 shrink-0" />}
            endContent={
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Passwort verbergen" : "Passwort anzeigen"}
                className="text-neutral-400 hover:text-neutral-200 transition-colors p-0.5"
              >
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
            classNames={LOGIN_INPUT_CLASSNAMES}
          />

          <Button
            type="submit"
            size="lg"
            isLoading={loading}
            fullWidth
            className="h-11 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 shadow-lg shadow-indigo-500/30 hover:brightness-105 active:scale-[0.99] transition-all mt-2"
          >
            {mode === "login" ? "Anmelden" : "Konto erstellen"}
          </Button>
        </form>
      </div>
    </div>
  );
}
