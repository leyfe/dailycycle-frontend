// src/components/ui/SheetHandle.jsx
import React, { useEffect, useRef } from "react";

function findScrollableY(target, boundary) {
  let el = target;
  while (el && el !== boundary) {
    if (el.scrollHeight > el.clientHeight + 2) {
      const style = window.getComputedStyle(el);
      if (style.overflowY === "auto" || style.overflowY === "scroll") {
        return el;
      }
    }
    el = el.parentElement;
  }
  return null;
}

export default function SheetHandle({ onClose }) {
  const handleRef = useRef(null);
  const movedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const handleEl = handleRef.current;
    const dlg = handleEl?.closest('[role="dialog"]');
    if (!dlg) return;

    let state = "idle"; // "idle" | "pending" | "dragging" | "aborted"
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastDragY = 0;
    let scrollEl = null;
    let startScrollTop = 0;
    let resetTimer = null;

    const clearResetTimer = () => {
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('input[type="range"], textarea, select, [contenteditable="true"]')
      ) {
        state = "aborted";
        return;
      }

      clearResetTimer();
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      startTime = performance.now();
      lastDragY = 0;
      movedRef.current = false;
      scrollEl = target instanceof Element ? findScrollableY(target, dlg) : null;
      startScrollTop = scrollEl ? scrollEl.scrollTop : 0;
      state = "pending";
    };

    const onTouchMove = (e) => {
      if (state === "idle" || state === "aborted") return;
      if (e.touches.length !== 1) {
        state = "aborted";
        return;
      }

      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (state === "pending") {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

        if (Math.abs(dx) > Math.abs(dy) || dy <= 0) {
          state = "aborted";
          return;
        }

        if (scrollEl && (startScrollTop > 2 || scrollEl.scrollTop > 2)) {
          state = "aborted";
          return;
        }

        state = "dragging";
        movedRef.current = true;
        dlg.style.willChange = "transform";
        dlg.style.transition = "none";
      }

      if (state === "dragging") {
        e.preventDefault();
        lastDragY = Math.max(0, dy);
        dlg.style.transform = `translateY(${lastDragY}px)`;
      }
    };

    const finishDrag = (isCancel) => {
      if (state !== "dragging") {
        state = "idle";
        return;
      }

      const elapsed = Math.max(1, performance.now() - startTime);
      const velocity = lastDragY / elapsed;
      const shouldClose =
        !isCancel && (lastDragY > 65 || (lastDragY > 24 && velocity > 0.4));

      dlg.style.willChange = "";

      if (shouldClose) {
        dlg.style.transition = "transform 180ms cubic-bezier(0.32, 0.72, 0, 1)";
        dlg.style.transform = "translateY(100%)";
        onCloseRef.current?.();
        resetTimer = setTimeout(() => {
          dlg.style.transition = "";
          dlg.style.transform = "";
        }, 240);
      } else {
        dlg.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
        dlg.style.transform = "";
      }

      state = "idle";
      lastDragY = 0;
    };

    const onTouchEnd = () => finishDrag(false);
    const onTouchCancel = () => finishDrag(true);

    dlg.addEventListener("touchstart", onTouchStart, { passive: true });
    dlg.addEventListener("touchmove", onTouchMove, { passive: false });
    dlg.addEventListener("touchend", onTouchEnd, { passive: true });
    dlg.addEventListener("touchcancel", onTouchCancel, { passive: true });

    return () => {
      clearResetTimer();
      dlg.removeEventListener("touchstart", onTouchStart);
      dlg.removeEventListener("touchmove", onTouchMove);
      dlg.removeEventListener("touchend", onTouchEnd);
      dlg.removeEventListener("touchcancel", onTouchCancel);
      dlg.style.willChange = "";
      dlg.style.transition = "";
      dlg.style.transform = "";
    };
  }, []);

  const handleClick = () => {
    if (!movedRef.current) onCloseRef.current?.();
    movedRef.current = false;
  };

  return (
    <div
      ref={handleRef}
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
