// src/components/ui/PRCelebrationLayer.jsx
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trophy, Sparkles, X } from "lucide-react";

const CONFETTI_COLORS = [
  "#f59e0b", // amber-500
  "#fbbf24", // amber-400
  "#f97316", // orange-500
  "#6366f1", // indigo-500
  "#ec4899", // pink-500
  "#10b981", // emerald-500
  "#38bdf8", // sky-400
  "#fde047", // yellow-300
];

function createBurst(width, height, originX, originY, angleBase, spread, count, power) {
  return Array.from({ length: count }, () => {
    const angle = angleBase + (Math.random() - 0.5) * spread;
    const speed = power * (0.45 + Math.random() * 0.75);
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: Math.random() * 7 + 5,
      h: Math.random() * 5 + 3,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.22,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: Math.random() * 0.12 + 0.05,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      isCircle: Math.random() < 0.22,
      alpha: 1,
      decay: 0.0045 + Math.random() * 0.004,
    };
  });
}

export default function PRCelebrationLayer() {
  const [prs, setPrs] = useState([]);
  const canvasRef = useRef(null);

  useEffect(() => {
    const onNewPR = (e) => {
      const list = e?.detail?.prs;
      if (Array.isArray(list) && list.length > 0) {
        setPrs(list);
      }
    };
    window.addEventListener("dailycycle:new-pr", onNewPR);
    return () => window.removeEventListener("dailycycle:new-pr", onNewPR);
  }, []);

  const isOpen = prs.length > 0;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPrs([]);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const W = window.innerWidth;
    const H = window.innerHeight;

    const particles = [
      ...createBurst(W, H, W * 0.5, H * 0.38, -Math.PI / 2, Math.PI * 1.15, 70, 13),
      ...createBurst(W, H, W * 0.12, H * 0.72, -Math.PI / 3, 0.7, 35, 15),
      ...createBurst(W, H, W * 0.88, H * 0.72, (-2 * Math.PI) / 3, 0.7, 35, 15),
    ];

    const secondWaveTimer = setTimeout(() => {
      const curW = window.innerWidth;
      const curH = window.innerHeight;
      particles.push(
        ...createBurst(curW, curH, curW * 0.3, curH * 0.25, -Math.PI / 2, Math.PI, 35, 10),
        ...createBurst(curW, curH, curW * 0.7, curH * 0.25, -Math.PI / 2, Math.PI, 35, 10)
      );
    }, 380);

    let raf = 0;
    const tick = () => {
      const curW = window.innerWidth;
      const curH = window.innerHeight;
      ctx.clearRect(0, 0, curW, curH);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx + Math.sin(p.wobble) * 0.7;
        p.y += p.vy;
        p.vx *= 0.975;
        p.vy = p.vy * 0.975 + 0.24;
        p.rot += p.vRot;
        p.wobble += p.wobbleSpeed;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > curH + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.isCircle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.38, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (particles.length > 0) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, curW, curH);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      clearTimeout(secondWaveTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [isOpen, prs]);

  if (!isOpen || typeof document === "undefined") return null;

  const close = () => setPrs([]);

  return createPortal(
    <div
      className="fixed inset-0 z-[99998] flex items-center justify-center p-5 bg-slate-950/65 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pr-celebration-title"
    >
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-10"
      />

      <div className="relative z-20 w-full max-w-sm rounded-3xl bg-white dark:bg-neutral-900 border border-amber-300/60 dark:border-amber-500/30 shadow-2xl shadow-amber-500/25 p-6 text-center animate-pop overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-amber-400/20 dark:bg-amber-500/15 blur-3xl pointer-events-none"
        />

        <button
          type="button"
          onClick={close}
          aria-label="Schließen"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:text-neutral-500 dark:hover:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <X size={18} />
        </button>

        <div className="relative mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/40 mb-4">
          <Trophy size={32} className="text-white" />
          <Sparkles
            size={16}
            className="text-amber-200 absolute -top-1.5 -right-1.5"
          />
        </div>

        <div className="text-[11px] font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">
          Persönliche Bestleistung
        </div>
        <h2
          id="pr-celebration-title"
          className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white"
        >
          {prs.length > 1 ? "Neue Rekorde!" : "Neuer Rekord!"}
        </h2>

        <div className="mt-4 space-y-2 max-h-56 overflow-y-auto text-left">
          {prs.map((item, idx) => (
            <div
              key={`${item}-${idx}`}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-700/40"
            >
              <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0">
                <Trophy size={13} />
              </span>
              <span className="text-sm font-bold text-slate-800 dark:text-amber-100 leading-snug">
                {item}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={close}
          className="mt-5 w-full py-3 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:brightness-105 active:scale-[0.98] transition-all shadow-lg shadow-amber-500/30"
        >
          Weiter
        </button>
      </div>
    </div>,
    document.body
  );
}
