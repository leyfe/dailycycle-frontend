// src/utils/confirmToast.jsx
import React from "react";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";

/**
 * Displays a prominent, two-row mobile-friendly confirmation toast.
 */
export function showConfirmToast({
  id,
  title,
  description = null,
  confirmLabel = "Bestätigen",
  cancelLabel = "Abbrechen",
  tone = "danger",
  duration = 7000,
  onConfirm,
}) {
  const isDanger = tone === "danger";

  toast.custom(
    (t) => (
      <div
        className={`w-[calc(100vw-24px)] max-w-md rounded-2xl p-4 backdrop-blur-2xl bg-white/95 dark:bg-neutral-900/95 text-slate-900 dark:text-white border-2 shadow-2xl space-y-3 animate-pop ${
          isDanger
            ? "border-rose-500/45 shadow-rose-500/20"
            : "border-indigo-500/45 shadow-indigo-500/20"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              isDanger
                ? "bg-rose-500/15 text-rose-500"
                : "bg-indigo-500/15 text-indigo-500"
            }`}
          >
            <AlertTriangle size={18} />
          </div>
          <div className="min-w-0 pt-0.5">
            <div className="text-sm font-bold leading-snug">{title}</div>
            {description && (
              <div className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                {description}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-200 active:scale-[0.98] transition-transform"
            onClick={() => toast.remove(t.id)}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`py-2.5 px-3 rounded-xl text-xs font-bold text-white shadow-md active:scale-[0.98] transition-transform ${
              isDanger
                ? "bg-gradient-to-r from-rose-500 to-pink-500 shadow-rose-500/25"
                : "bg-gradient-to-r from-indigo-500 to-violet-600 shadow-indigo-500/25"
            }`}
            onClick={() => {
              toast.remove(t.id);
              onConfirm?.();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    ),
    { id, duration }
  );
}
