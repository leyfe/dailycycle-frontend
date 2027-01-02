// src/components/gym/ActiveSessionBar.jsx
import React, { useContext, useEffect, useRef, useState } from "react";
import * as Icons from "lucide-react";
import { toast } from "react-hot-toast";
import { AppContext } from "../../context/AppContext";
import { toISO } from "../index";
import { getDisciplineMeta } from "@/utils/trainingConfig";
import HabitIntensityModal from "../habits/HabitIntensityModal";
import LongTimerModal from "./LongTimerModal";
import { showPRToast } from "@/utils/prToast";

const LONG_TIMER_SEC = 90 * 60; // 1,5 Stunden

export default function ActiveSessionBar() {
  const {
    activeSession,
    finishActiveSession,
    isDateInTestWeek,
    hasTestDayForSplitInMonth,
    logTestDay,
    sessions,
    detectSessionPRs,
  } = useContext(AppContext);
  const [open, setOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showLongTimer, setShowLongTimer] = useState(false);
  const stopHandlerRef = useRef(null);
  const mountedAtRef = useRef(Date.now());
  const openTimerRef = useRef(null);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    return () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
    };
  }, [activeSession?.id]);

  const handleOpenModal = () => {
    const elapsed = Date.now() - mountedAtRef.current;
    const waitMs = Math.max(0, 360 - elapsed);
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (waitMs > 0) {
      openTimerRef.current = setTimeout(() => setOpen(true), waitMs);
    } else {
      setOpen(true);
    }
  };

  useEffect(() => {
    setClosing(false);
  }, [activeSession?.id]);

  useEffect(() => {
    const onStopEvent = () => stopHandlerRef.current?.();
    window.addEventListener("dailycycle:stop-session", onStopEvent);
    return () => window.removeEventListener("dailycycle:stop-session", onStopEvent);
  }, []);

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
    setClosing(true);
    window.dispatchEvent(new CustomEvent("dailycycle:stopping-session", { detail: true }));
    try {
      await new Promise((r) => setTimeout(r, 370));
      const iso = activeSession.date || toISO(new Date());
      const exercises = Array.isArray(activeSession.exercises)
        ? activeSession.exercises
        : [];
      const override =
        manualMinutes != null && manualMinutes > 0
          ? { ...activeSession, duration: Number(manualMinutes) }
          : null;
      const saved = await finishActiveSession(override);
      const splitName = activeSession.focus || meta.label;
      const shouldLogTest =
        isDateInTestWeek(iso) ||
        (activeSession.discipline === "gym" &&
          Boolean(activeSession.focus) &&
          !hasTestDayForSplitInMonth(iso, splitName));
      if (shouldLogTest) {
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
      if (prs.length > 0) showPRToast(prs);
    } catch (err) {
      console.error("Fehler beim Beenden der Session:", err);
      setClosing(false);
      window.dispatchEvent(new CustomEvent("dailycycle:stopping-session", { detail: false }));
      toast.error("Fehler beim Beenden der Session");
    } finally {
      setStopping(false);
    }
  };

  const handleStop = (e) => {
    e?.stopPropagation?.();
    if (stopping) return;
    if (elapsedSec >= LONG_TIMER_SEC) {
      setShowLongTimer(true);
      return;
    }
    performStop(null);
  };
  stopHandlerRef.current = handleStop;

  return (
    <>
      <div
        style={{ transform: "translate3d(0, 0, 0)", WebkitTransform: "translate3d(0, 0, 0)" }}
        className="fixed bottom-[calc(var(--nav-bottom)+var(--nav-height)+var(--nav-bottom)*0.5)] left-0 right-0 mx-auto z-40 w-[calc(100%-24px)] max-w-md will-change-transform"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={handleOpenModal}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleOpenModal();
            }
          }}
          style={{
            background: `linear-gradient(180deg, ${meta.gradFrom} 0%, ${meta.gradTo} 85%, ${meta.gradTo} 100%)`,
          }}
          className={`${
            closing ? "animate-session-shrink pointer-events-none" : "animate-session-grow"
          } relative w-full min-h-[52px] rounded-2xl px-4 py-3.5 text-white shadow-xl shadow-black/20 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform cursor-pointer`}
        >
          {/* Exact circular 90° quarter-circle fillets matching BottomNav's circular cutout */}
          <svg
            aria-hidden="true"
            viewBox="0 0 116 24"
            className="pointer-events-none absolute -bottom-[22px] left-1/2 -translate-x-1/2 w-[116px] h-[24px]"
          >
            <path
              d="M 0 0 L 116 0 L 116 1 L 100 1 A 16 16 0 0 0 84 17 L 58 24 L 32 17 A 16 16 0 0 0 16 1 L 0 1 Z"
              fill={meta.gradTo}
            />
          </svg>
          <div className="flex items-center gap-2.5 min-w-0">
            <DIcon size={16} className="shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-xs font-bold truncate">{sessionTitle}</div>
              {exCount > 0 && (
                <div className="text-[10px] text-white/80">
                  {exCount} Übung{exCount === 1 ? "" : "en"}
                </div>
              )}
            </div>
          </div>

          <span className="text-xs font-mono font-semibold text-white/90 shrink-0">
            {formatTimer(elapsedSec)}
          </span>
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
