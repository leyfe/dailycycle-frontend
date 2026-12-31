// src/utils/prToast.jsx
export function showPRToast(prs = []) {
  if (!Array.isArray(prs) || prs.length === 0) return;
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate([40, 40, 80]);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("dailycycle:new-pr", { detail: { prs } })
    );
  }
}
