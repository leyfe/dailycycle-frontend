// src/components/habits/ButtonConfetti.jsx
import React, { useEffect, useRef } from "react";

export default function ButtonConfetti({ trigger, size = "sm" }) {
  const canvasRef = useRef(null);
  const isLarge = size === "lg";
  const W = isLarge ? 340 : 150;
  const H = isLarge ? 240 : 150;

  useEffect(() => {
    if (!trigger) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.width = W;
    canvas.height = H;

    const count = isLarge ? 70 : 25;
    const parts = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = isLarge ? Math.random() * 7 + 2.5 : Math.random() * 4 + 1;
      return {
        x: W / 2,
        y: H / 2,
        w: isLarge ? Math.random() * 6 + 4 : Math.random() * 3 + 2,
        h: isLarge ? Math.random() * 4 + 3 : Math.random() * 3 + 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isLarge ? 2 : 0),
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        hue: Math.random() * 360,
        alpha: 1,
      };
    });

    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `hsla(${p.hue}, 92%, 60%, ${p.alpha})`;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();

        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 + (isLarge ? 0.14 : 0);
        p.rot += p.vRot;
        p.alpha -= isLarge ? 0.015 : 0.03;
      });
      for (let i = parts.length - 1; i >= 0; i--) {
        if (parts[i].alpha <= 0) parts.splice(i, 1);
      }
      if (parts.length > 0) {
        raf = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, W, H);
    };
  }, [trigger, isLarge, W, H]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute pointer-events-none top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ width: W, height: H }}
    />
  );
}
