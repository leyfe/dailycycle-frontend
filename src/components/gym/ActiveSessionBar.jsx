// src/components/gym/ActiveSessionBar.jsx
import React, { useContext, useEffect, useState } from "react";
import { Square } from "lucide-react";
import * as Icons from "lucide-react";
import { toast } from "react-hot-toast";
import { AppContext } from "../../context/AppContext";
import { toISO } from "../index";
import { getDisciplineMeta } from "@/utils/trainingConfig";
import HabitIntensityModal from "../habits/HabitIntensityModal";
import LongTimerModal from "./LongTimerModal";

const LONG_TIMER_SEC = 90 * 60; // 1,5 Stunden

export default function ActiveSessionBar() {
  const {
    activeSession,
    finishActiveSession,
    isDateInTestWeek,
    logTestDay,
    sessions,
    detectSessionPRs,
  } = useContext(AppContext);
  const [open, setOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [showLongTimer, setShowLongTimer] = useState(false);

  useEffect(() => {
    if (!activeSession?.startedAt) return;
    const update = () => {
      setElapsedSec(
        Math.max(0, Math.floor((Date.now() - activeSession.startedAt) / 1000))
      );
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [activeSession?.startedAt]);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (!activeSession) return null;

  const meta = getDisciplineMeta(activeSession.discipline);
  const DIcon = Icons[meta.icon] || Icons.Dumbbell;
  const exCount = (activeSession.exercises || []).length;
  const sessionTitle =
    activeSession.habit_name ||
    (activeSession.discipline === "gym" && activeSession.focus
      ? `Gym · ${activeSession.focus}`
      : meta.label);

  const performStop = async (manualMinutes = null) => {
    if (stopping) return;
    setStopping(true);
    try {
      const iso = activeSession.date || toISO(new Date());
      const exercises = Array.isArray(activeSession.exercises)
        ? activeSession.exercises
        : [];
      const override =
        manualMinutes != null && manualMinutes > 0
          ? { ...activeSession, duration: Number(manualMinutes) }
          : null;
      const saved = await finishActiveSession(override);
      if (isDateInTestWeek(iso)) {
        const testResults = exercises.map((ex) => {
          const setList = Array.isArray(ex.setList) ? ex.setList : [];
          const bestSet = setList.reduce(
            (best, st) => {
              const w = st.weight != null ? Number(st.weight) : 0;
              const bW = best.weight != null ? Number(best.weight) : 0;
              return w > bW || (w === bW && Number(st.reps || 0) > Number(best.reps || 0))
                ? st
                : best;
            },
            setList[0] || { reps: ex.reps, weight: ex.weight }
          );
          return {
            name: ex.name,
            weight: bestSet?.weight ?? null,
            reps: bestSet?.reps ?? null,
          };
        });
        if (testResults.length > 0) {
          await logTestDay({
            date: iso,
            splitDay: activeSession.focus || meta.label,
            notes: activeSession.notes || `Aus Session (${saved?.duration || 0} min)`,
            results: testResults,
          });
        }
      }
      toast.success(`Session beendet: ${sessionTitle}`);
      const prs = detectSessionPRs ? detectSessionPRs(saved, sessions) : [];
      if (prs.length > 0) {
        if (navigator.vibrate) navigator.vibrate([30, 30, 60]);
        toast.success(`🏆 Neuer PR: ${prs.slice(0, 2).join(" · ")}`, {
          duration: 4500,
        });
      }
    } catch (err) {
      console.error("Fehler beim Beenden der Session:", err);
      toast.error("Fehler beim Beenden der Session");
    } finally {
      setStopping(false);
    }
  };

  const handleStop = (e) => {
    e.stopPropagation();
    if (stopping) return;
    if (elapsedSec >= LONG_TIMER_SEC) {
      setShowLongTimer(true);
      return;
    }
    performStop(null);
  };

  return (
    <>
      <div className="fixed bottom-[calc(3.8rem+2*max(0.75rem,env(safe-area-inset-bottom)))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-md">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          className={`w-full rounded-2xl px-3.5 py-2.5 bg-gradient-to-r ${meta.btnGradient} text-white shadow-xl border border-white/15 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform cursor-pointer`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-300 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-300" />
            </span>
            <DIcon size={16} className="shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-xs font-bold truncate">{sessionTitle}</div>
              <div className="text-[10px] text-white/80 font-mono">
                Läuft · {formatTimer(elapsedSec)}
                {exCount > 0 ? ` · ${exCount} Übung${exCount === 1 ? "" : "en"}` : ""}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={stopping}
            onClick={handleStop}
            aria-label="Session stoppen"
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 text-white shrink-0 flex items-center justify-center active:scale-95 transition-all disabled:opacity-60"
          >
            <Square size={12} className="fill-current" />
          </button>
        </div>
      </div>

      <HabitIntensityModal
        isOpen={open}
        habit={null}
        resumeActiveSession
        onClose={() => setOpen(false)}
      />

      <LongTimerModal
        isOpen={showLongTimer}
        elapsedSec={elapsedSec}
        onCancel={() => setShowLongTimer(false)}
        onConfirm={(manualMin) => {
          setShowLongTimer(false);
          performStop(manualMin);
        }}
      />
    </>
  );
}
