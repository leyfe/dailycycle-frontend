// src/components/ui/SheetHandle.jsx
import React, { useRef } from "react";

export default function SheetHandle({ onClose }) {
  const startYRef = useRef(null);
  const movedRef = useRef(false);
  const dialogRef = useRef(null);

  const handleTouchStart = (e) => {
    const t = e.touches?.[0];
    if (!t) return;
    startYRef.current = t.clientY;
    movedRef.current = false;
    const dlg = e.currentTarget.closest('section[role="dialog"]');
    dialogRef.current = dlg;
    if (dlg) dlg.style.transition = "none";
  };

  const handleTouchMove = (e) => {
    if (startYRef.current == null) return;
    const t = e.touches?.[0];
    if (!t) return;
    const dy = Math.max(0, t.clientY - startYRef.current);
    if (dy > 6) movedRef.current = true;
    if (dialogRef.current && dy > 0) {
      dialogRef.current.style.transform = `translateY(${dy}px)`;
    }
  };

  const handleTouchEnd = (e) => {
    if (startYRef.current == null) return;
    const t = e.changedTouches?.[0];
    const dy = t ? t.clientY - startYRef.current : 0;
    startYRef.current = null;
    const dlg = dialogRef.current;
    dialogRef.current = null;
    if (dlg) {
      dlg.style.transition = "transform 200ms ease-out";
      dlg.style.transform = "";
    }
    if (dy > 55) {
      onClose?.();
    }
  };

  const handleClick = () => {
    if (!movedRef.current) onClose?.();
    movedRef.current = false;
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label="Nach unten ziehen zum Schließen"
      className="w-full pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
    >
      <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-neutral-700" />
    </div>
  );
}
