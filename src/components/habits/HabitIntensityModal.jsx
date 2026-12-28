// src/components/habits/HabitIntensityModal.jsx
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Slider,
  Input,
  Textarea,
  Chip,
} from "@nextui-org/react";
import { toast } from "react-hot-toast";
import * as Icons from "lucide-react";
import { Plus, Minus, X, ChevronDown, ChevronUp, Trash2, Trophy, Check, Scale } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { toISO } from "../index";
import {
  DISCIPLINE_LIST,
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
} from "@/utils/trainingConfig";
import {
  GYM_SPLITS,
  getExercisesForDay,
  getNextSplitDay,
} from "@/utils/gymSplits";
import LongTimerModal from "../gym/LongTimerModal";

const LONG_TIMER_SEC = 90 * 60; // 1,5 Stunden

const FREE_EXERCISES = [
  "Liegestütze",
  "Klimmzüge",
  "Sit-Ups",
  "Kniebeugen",
  "Burpees",
  "Plank",
];

export default function HabitIntensityModal({
  habit,
  isOpen,
  onClose,
  date,
  alsoIncrement = false,
  presetDiscipline = null,
  presetFocus = null,
  resumeActiveSession = false,
  editSession = null,
}) {
  const {
    sessions,
    gymConfig,
    getSplitForDate,
    logSession,
    updateSession,
    increment,
    activeDate,
    activeSession,
    startOrUpdateActiveSession,
    finishActiveSession,
    discardActiveSession,
    isDateInTestWeek,
    logTestDay,
    detectSessionPRs,
    bodyWeights,
    logBodyWeight,
  } = useContext(AppContext);
  const targetDate = date || activeDate || new Date();
  const targetISO = editSession?.date || toISO(targetDate);
  const todayISO = toISO(new Date());
  const isEditMode = !!editSession;
  const isLiveMode = !isEditMode && (resumeActiveSession || targetISO === todayISO);
  const isPlannedTestToday = isDateInTestWeek(targetISO);

  const initialDiscipline = useMemo(
    () =>
      presetDiscipline || (habit ? getDisciplineMeta(habit).key : "gym"),
    [habit, presetDiscipline]
  );

  const [discipline, setDiscipline] = useState(initialDiscipline);
  const [intensity, setIntensity] = useState(7);
  const [duration, setDuration] = useState("");
  const [distance, setDistance] = useState("");
  const [focus, setFocus] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [exercises, setExercises] = useState([]);
  const [customExercise, setCustomExercise] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [editingDuration, setEditingDuration] = useState(false);
  const [saving, setSaving] = useState(false);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [logMode, setLogMode] = useState("training");
  const [bwInput, setBwInput] = useState("");
  const [sheetDragY, setSheetDragY] = useState(0);
  const [showLongTimerPrompt, setShowLongTimerPrompt] = useState(false);
  const sheetTouchStartY = useRef(null);
  const autoStartedLiveRef = useRef(false);

  useEffect(() => {
    if (!isOpen || !isLiveMode || !activeSession?.startedAt) return;
    const tick = () => {
      setLiveElapsedSec(Math.max(0, Math.floor((Date.now() - activeSession.startedAt) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isOpen, isLiveMode, activeSession?.startedAt]);

  const formatElapsed = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const meta = getDisciplineMeta(discipline);
  const IconComp = Icons[meta.icon] || Icons.Dumbbell;

  const activeSplitCfg = getSplitForDate
    ? getSplitForDate(toISO(targetDate))
    : gymConfig;
  const activeSplit = GYM_SPLITS[activeSplitCfg?.split] || GYM_SPLITS.ppl;
  const focusChoices = useMemo(() => {
    if (discipline !== "gym") return meta.focusOptions || [];
    if (focus && !activeSplit.days.includes(focus)) {
      return [...activeSplit.days, focus];
    }
    return activeSplit.days;
  }, [discipline, meta.focusOptions, activeSplit.days, focus]);

  const getLastExerciseSets = (exerciseName, disc = discipline) => {
    for (const s of sessions || []) {
      const match = (s.exercises || []).find(
        (ex) => ex.name?.toLowerCase() === exerciseName.toLowerCase()
      );
      if (match) {
        if (Array.isArray(match.setList) && match.setList.length > 0) {
          // Find last non-empty weight in that exercise as fallback
          let lastW = "";
          for (const st of match.setList) {
            if (st.weight !== "" && st.weight != null) lastW = st.weight;
          }
          return match.setList.map((st) => ({
            reps: st.reps ?? 10,
            weight: st.weight !== "" && st.weight != null ? st.weight : lastW,
            done: false,
          }));
        }
        const count = Math.max(1, Number(match.sets || (disc === "free" ? 1 : 3)));
        return Array.from({ length: count }, () => ({
          reps: match.reps ?? (disc === "free" ? 25 : 10),
          weight: match.weight ?? "",
        }));
      }
    }
    if (disc === "free") {
      return [{ reps: 25, weight: "", done: false }];
    }
    let defaultSets = 3;
    try {
      const savedPrefs = JSON.parse(localStorage.getItem("dailycycle.prefs") || "{}");
      if (Number(savedPrefs?.defaultSets) >= 1) defaultSets = Number(savedPrefs.defaultSets);
    } catch {}
    return Array.from({ length: defaultSets }, () => ({
      reps: 10,
      weight: "",
      done: false,
    }));
  };

  useEffect(() => {
    if (!isOpen) return;

    // Edit an already logged session
    if (editSession) {
      setDiscipline(editSession.discipline || "gym");
      setFocus(editSession.focus || "");
      setCustomTitle(editSession.habit_name || "");
      setExercises(
        Array.isArray(editSession.exercises)
          ? editSession.exercises.map((ex) => ({
              name: ex.name,
              setList:
                Array.isArray(ex.setList) && ex.setList.length > 0
                  ? ex.setList
                  : [{ reps: ex.reps ?? 10, weight: ex.weight ?? "" }],
            }))
          : []
      );
      setIntensity(editSession.intensity ?? 7);
      setDuration(editSession.duration ? String(editSession.duration) : "");
      setDistance(editSession.distance != null ? String(editSession.distance) : "");
      setNotes(editSession.notes || "");
      setCustomExercise("");
      setShowMore(false);
      return;
    }

    // Never overwrite a running live session; resume it instead
    if (isLiveMode && activeSession) {
      if (!resumeActiveSession) {
        toast("Es läuft bereits eine Session");
      }
      setDiscipline(activeSession.discipline || "gym");
      setFocus(activeSession.focus || "");
      setCustomTitle(activeSession.customTitle || "");
      setExercises(Array.isArray(activeSession.exercises) ? activeSession.exercises : []);
      setIntensity(activeSession.intensity ?? 7);
      setDuration(activeSession.duration ? String(activeSession.duration) : "");
      setDistance(activeSession.distance != null ? String(activeSession.distance) : "");
      setNotes(activeSession.notes || "");
      setCustomExercise("");
      setShowMore(false);
      setEditingDuration(false);
      return;
    }

    const disc =
      presetDiscipline || (habit ? getDisciplineMeta(habit).key : "gym");
    setDiscipline(disc);

    const last = (sessions || []).find((s) =>
      habit?.id ? String(s.habit_id) === String(habit.id) : s.discipline === disc
    );

    const dMeta = getDisciplineMeta(disc);
    const initIntensity = last?.intensity ?? 7;
    const initDuration =
      isLiveMode ? "" : String(last?.duration || dMeta.defaultDuration || 45);
    const initDistance =
      last?.distance != null
        ? String(last.distance)
        : dMeta.defaultDistance != null
        ? String(dMeta.defaultDistance)
        : "";

    const defaultFocus =
      presetFocus ||
      (disc === "gym"
        ? getNextSplitDay(activeSplitCfg?.split, sessions)
        : last?.focus || dMeta.focusOptions?.[0] || "");

    setIntensity(initIntensity);
    setDuration(initDuration);
    setDistance(initDistance);
    setFocus(defaultFocus);
    setCustomTitle("");
    setExercises([]);
    setCustomExercise("");
    setNotes("");
    setShowMore(false);
    setEditingDuration(false);
    setLogMode("training");
    const latestBw =
      Array.isArray(bodyWeights) && bodyWeights.length > 0
        ? bodyWeights[bodyWeights.length - 1]?.weight
        : null;
    setBwInput(latestBw != null ? String(latestBw) : "");
    autoStartedLiveRef.current = false;

    if (isPlannedTestToday && !isEditMode && !resumeActiveSession) {
      toast.custom(
        (t) => (
          <div
            onClick={() => toast.remove(t.id)}
            className="w-[calc(100vw-32px)] max-w-sm rounded-2xl px-4 py-3 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 text-white shadow-xl shadow-amber-500/35 border border-amber-300/40 flex items-center gap-3 cursor-pointer animate-pop"
          >
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Trophy size={18} className="text-white" />
            </div>
            <div className="text-sm font-bold leading-tight">
              Testwoche aktiv!
            </div>
          </div>
        ),
        { duration: 3400, id: "testweek-active" }
      );
    }

    if (isLiveMode) {
      autoStartedLiveRef.current = true;
      startOrUpdateActiveSession({
        id: `live_${Date.now()}`,
        startedAt: Date.now(),
        date: targetISO,
        discipline: disc,
        focus: defaultFocus,
        customTitle: "",
        exercises: [],
        intensity: initIntensity,
        duration: "",
        distance: initDistance ? Number(initDistance) : null,
        notes: "",
      });
    }
  }, [isOpen]);

  // Auto-sync every change to activeSession when in live mode
  useEffect(() => {
    if (!isOpen || !isLiveMode) return;
    const resolvedName =
      customTitle.trim() ||
      (discipline === "gym" && focus
        ? `Gym · ${focus}`
        : discipline === "free" && focus
        ? focus
        : meta.label);

    startOrUpdateActiveSession((prev) => ({
      ...(prev || {}),
      id: prev?.id || `live_${Date.now()}`,
      startedAt: prev?.startedAt || Date.now(),
      date: targetISO,
      discipline,
      focus,
      customTitle,
      habit_name: resolvedName,
      exercises,
      intensity: Number(intensity),
      duration: duration ? Number(duration) : "",
      distance:
        discipline === "running" || discipline === "swimming"
          ? Number(distance) || 0
          : null,
      notes,
    }));
  }, [
    isOpen,
    isLiveMode,
    discipline,
    focus,
    customTitle,
    exercises,
    intensity,
    duration,
    distance,
    notes,
  ]);

  const handleDisciplineSwitch = (key) => {
    setDiscipline(key);
    const dMeta = getDisciplineMeta(key);
    setFocus(
      key === "gym"
        ? getNextSplitDay(activeSplitCfg?.split, sessions)
        : dMeta.focusOptions?.[0] || ""
    );
    if (!isLiveMode && dMeta.defaultDuration) {
      setDuration(String(dMeta.defaultDuration));
    } else if (isLiveMode) {
      setDuration("");
      setEditingDuration(false);
    }
    setDistance(dMeta.defaultDistance != null ? String(dMeta.defaultDistance) : "");
    setExercises([]);
  };

  const getLastExerciseDate = (exerciseName) => {
    const found = (sessions || []).find((s) =>
      (s.exercises || []).some(
        (ex) => ex.name?.toLowerCase() === exerciseName.toLowerCase()
      )
    );
    return found?.date || null;
  };

  const addExercise = (name) => {
    const clean = name.trim();
    if (!clean) return;
    if (exercises.some((e) => e.name.toLowerCase() === clean.toLowerCase())) return;
    const setList = getLastExerciseSets(clean, discipline);
    const lastDate = getLastExerciseDate(clean);
    setExercises((list) => [{ name: clean, setList, lastDate }, ...list]);
  };

  const toggleSetDone = (exIdx, setIdx) => {
    setExercises((list) =>
      list.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          setList: ex.setList.map((st, j) =>
            j === setIdx ? { ...st, done: !st.done } : st
          ),
        };
      })
    );
  };

  const addSetToExercise = (exIdx) => {
    setExercises((list) =>
      list.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.setList[ex.setList.length - 1] || { reps: 10, weight: "" };
        return { ...ex, setList: [...ex.setList, { ...last, done: false }] };
      })
    );
  };

  const updateSetField = (exIdx, setIdx, field, val) => {
    setExercises((list) =>
      list.map((ex, i) => {
        if (i !== exIdx) return ex;
        const nextSets = ex.setList.map((st, j) => {
          if (j === setIdx) return { ...st, [field]: val };
          // Auto-fill empty subsequent sets' weight from the edited set
          if (
            field === "weight" &&
            j > setIdx &&
            (st.weight === "" || st.weight == null)
          ) {
            return { ...st, weight: val };
          }
          return st;
        });
        return { ...ex, setList: nextSets };
      })
    );
  };

  const stepSetField = (exIdx, setIdx, field, delta) => {
    setExercises((list) =>
      list.map((ex, i) => {
        if (i !== exIdx) return ex;
        const nextSets = ex.setList.map((st, j) => {
          if (j !== setIdx) return st;
          const cur = Number(st[field] || 0);
          const next = Math.max(0, Number((cur + delta).toFixed(1)));
          return { ...st, [field]: next };
        });
        return { ...ex, setList: nextSets };
      })
    );
  };

  const removeSetFromExercise = (exIdx, setIdx) => {
    setExercises((list) =>
      list
        .map((ex, i) => {
          if (i !== exIdx) return ex;
          const nextSets = ex.setList.filter((_, j) => j !== setIdx);
          return nextSets.length > 0 ? { ...ex, setList: nextSets } : null;
        })
        .filter(Boolean)
    );
  };

  const removeExercise = (idx) => {
    setExercises((list) => list.filter((_, i) => i !== idx));
  };

  const suggestedExercises = useMemo(
    () =>
      discipline === "gym"
        ? getExercisesForDay(focus)
        : discipline === "free"
        ? FREE_EXERCISES
        : [],
    [discipline, focus]
  );

  const effectiveDuration = useMemo(() => {
    if (duration !== "" && Number(duration) > 0) return Number(duration);
    if (isLiveMode && liveElapsedSec > 0) return liveElapsedSec / 60;
    return 0;
  }, [duration, isLiveMode, liveElapsedSec]);

  const livePace = useMemo(() => {
    if (discipline === "running") return formatPace(distance, effectiveDuration);
    if (discipline === "swimming") return formatSwimPace(distance, effectiveDuration);
    return null;
  }, [discipline, distance, effectiveDuration]);

  const handleSave = async (overrideDuration = null) => {
    if (saving) return;

    // Ask if user forgot to stop timer when live session ran >= 1.5h and no manual duration was entered
    if (
      typeof overrideDuration !== "number" &&
      !isEditMode &&
      isLiveMode &&
      !(Number(duration) > 0) &&
      liveElapsedSec >= LONG_TIMER_SEC
    ) {
      setShowLongTimerPrompt(true);
      return;
    }

    setSaving(true);
    try {
      const iso = toISO(targetDate);
      const cleanExercises =
        discipline === "gym" || discipline === "free"
          ? exercises.map((ex) => {
              const setList = (ex.setList || []).map((st) => ({
                reps: Number(st.reps || 0),
                weight:
                  st.weight !== "" && st.weight != null ? Number(st.weight) : null,
              }));
              const first = setList[0] || { reps: 0, weight: null };
              const maxW = setList.reduce(
                (m, st) => (st.weight != null && (m === null || st.weight > m) ? st.weight : m),
                null
              );
              return {
                name: ex.name,
                sets: setList.length,
                reps: first.reps,
                weight: maxW,
                setList,
              };
            })
          : [];

      const resolvedName =
        habit?.name ||
        (discipline === "free" && customTitle.trim()
          ? customTitle.trim()
          : discipline === "gym" && focus
          ? `Gym · ${focus}`
          : discipline === "free" && focus
          ? focus
          : meta.label);

      const effectiveDur =
        typeof overrideDuration === "number" && overrideDuration > 0
          ? overrideDuration
          : Number(duration) || 0;

      const payload = {
        habit_id: habit?.id || null,
        habit_name: resolvedName,
        discipline,
        intensity: Number(intensity),
        duration: effectiveDur,
        distance:
          discipline === "running" || discipline === "swimming"
            ? Number(distance) || 0
            : null,
        focus,
        notes: notes.trim(),
        exercises: cleanExercises,
        date: iso,
      };

      if (isEditMode) {
        updateSession(editSession.id, payload);
        toast.success("Einheit aktualisiert");
        onClose();
      } else if (isLiveMode) {
        onClose();
        const saved = await finishActiveSession({
          ...(activeSession || {}),
          ...payload,
        });
        // If today is a planned Testtag, automatically record results into Testtag evaluation
        if (isPlannedTestToday) {
          const testResults = cleanExercises.map((ex) => {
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
              splitDay: focus || meta.label,
              notes: notes.trim() || `Aus Session (${saved?.duration || 0} min)`,
              results: testResults,
            });
          }
        }
        toast.success(`Session beendet: ${resolvedName}`);
        const prs = detectSessionPRs ? detectSessionPRs(saved || payload, sessions) : [];
        if (prs.length > 0) {
          if (navigator.vibrate) navigator.vibrate([30, 30, 60]);
          toast.success(`🏆 Neuer PR: ${prs.slice(0, 2).join(" · ")}`, {
            duration: 4500,
          });
        }
      } else {
        onClose();
        const saved = await logSession(payload);
        if (alsoIncrement && habit?.id) {
          await increment(habit.id, targetDate);
        }
        toast.success(`${resolvedName} gespeichert`);
        const prs = detectSessionPRs ? detectSessionPRs(saved || payload, sessions) : [];
        if (prs.length > 0) {
          if (navigator.vibrate) navigator.vibrate([30, 30, 60]);
          toast.success(`🏆 Neuer PR: ${prs.slice(0, 2).join(" · ")}`, {
            duration: 4500,
          });
        }
      }
    } catch (err) {
      console.error("Fehler beim Speichern:", err);
      toast.error("Fehler beim Speichern der Einheit");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setSheetDragY(0);
          onClose();
        }
      }}
      hideCloseButton
      placement="bottom-center"
      backdrop="blur"
      scrollBehavior="inside"
      className="max-w-full sm:max-w-lg m-0 sm:m-auto"
    >
      <ModalContent
        style={{
          transform: sheetDragY > 0 ? `translateY(${sheetDragY}px)` : undefined,
          transition:
            sheetDragY === 0
              ? "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
        }}
        className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh]"
      >
        {(closeModal) => (
          <>
            <div
              onTouchStart={(e) => {
                sheetTouchStartY.current = e.touches[0].clientY;
              }}
              onTouchMove={(e) => {
                if (sheetTouchStartY.current === null) return;
                const dy = e.touches[0].clientY - sheetTouchStartY.current;
                if (dy > 0) setSheetDragY(dy);
              }}
              onTouchEnd={() => {
                if (sheetDragY > 75) {
                  setSheetDragY(0);
                  sheetTouchStartY.current = null;
                  onClose();
                } else {
                  setSheetDragY(0);
                  sheetTouchStartY.current = null;
                }
              }}
              onTouchCancel={() => {
                setSheetDragY(0);
                sheetTouchStartY.current = null;
              }}
            >
              <div className="flex justify-center pt-2.5 pb-0.5 cursor-grab active:cursor-grabbing">
                <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-neutral-700" />
              </div>
              <ModalHeader className="flex items-center justify-between gap-2 px-4 pt-3 sm:pt-4 pb-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`p-2 rounded-xl border shrink-0 ${
                    logMode === "weight"
                      ? "bg-teal-500/15 text-teal-500 border-teal-500/30"
                      : meta.badgeClass
                  }`}
                >
                  {logMode === "weight" ? <Scale size={18} /> : <IconComp size={18} />}
                </div>
                <div className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                  <span className="truncate">
                    {logMode === "weight"
                      ? "Körpergewicht"
                      : isEditMode
                      ? "Einheit bearbeiten"
                      : habit?.name || "Training loggen"}
                  </span>
                  {isLiveMode && logMode === "training" && (
                    <span className={`text-xs font-mono px-2 py-0.5 rounded-full border shrink-0 ${meta.badgeClass}`}>
                      {formatElapsed(liveElapsedSec)}
                    </span>
                  )}
                </div>
              </div>
              {!isEditMode && (
                <button
                  type="button"
                  onClick={() =>
                    setLogMode((m) => (m === "weight" ? "training" : "weight"))
                  }
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 flex items-center gap-1 transition-all ${
                    logMode === "weight"
                      ? "bg-teal-500 text-white border-transparent shadow-sm"
                      : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                  }`}
                >
                  <Scale size={12} />
                  <span>{logMode === "weight" ? "Training" : "Gewicht"}</span>
                </button>
              )}
              </ModalHeader>
            </div>

            {logMode === "weight" ? (
              <>
                <ModalBody className="space-y-4 px-4 pt-2 pb-2">
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Aktuelles Körpergewicht für {targetISO} eintragen:
                  </p>
                  <div className="flex items-center justify-between gap-2 py-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setBwInput((v) =>
                            String(Math.max(20, Number((Number(v || 75) - 0.5).toFixed(1))))
                          )
                        }
                        className="h-10 px-2.5 rounded-xl bg-slate-100 dark:bg-neutral-800 text-xs font-bold text-slate-600 dark:text-neutral-300 active:scale-90 transition-transform"
                      >
                        -0.5
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBwInput((v) =>
                            String(Math.max(20, Number((Number(v || 75) - 0.1).toFixed(1))))
                          )
                        }
                        className="h-10 px-2.5 rounded-xl bg-slate-100 dark:bg-neutral-800 text-xs font-bold text-slate-600 dark:text-neutral-300 active:scale-90 transition-transform"
                      >
                        -0.1
                      </button>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <input
                        type="number"
                        step="0.1"
                        inputMode="decimal"
                        aria-label="Körpergewicht in kg"
                        placeholder="75.0"
                        value={bwInput}
                        onChange={(e) => setBwInput(e.target.value)}
                        className="w-20 h-11 text-center bg-transparent text-2xl font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none"
                      />
                      <span className="text-xs font-semibold text-slate-400">kg</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setBwInput((v) =>
                            String(Number((Number(v || 75) + 0.1).toFixed(1)))
                          )
                        }
                        className="h-10 px-2.5 rounded-xl bg-teal-500/15 text-xs font-bold text-teal-600 dark:text-teal-400 active:scale-90 transition-transform"
                      >
                        +0.1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBwInput((v) =>
                            String(Number((Number(v || 75) + 0.5).toFixed(1)))
                          )
                        }
                        className="h-10 px-2.5 rounded-xl bg-teal-500/15 text-xs font-bold text-teal-600 dark:text-teal-400 active:scale-90 transition-transform"
                      >
                        +0.5
                      </button>
                    </div>
                  </div>
                </ModalBody>
                <ModalFooter className="flex items-center justify-end gap-2 px-4 pb-5">
                  <Button
                    variant="light"
                    onPress={() => {
                      if (autoStartedLiveRef.current && !(exercises?.length > 0)) {
                        discardActiveSession();
                      }
                      closeModal();
                    }}
                  >
                    Abbrechen
                  </Button>
                  <Button
                    className="bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-semibold shadow-md"
                    onPress={() => {
                      const val = Number(String(bwInput).replace(",", "."));
                      if (!val || Number.isNaN(val) || val <= 0) {
                        toast.error("Bitte gültiges Gewicht eingeben");
                        return;
                      }
                      logBodyWeight(val, targetISO);
                      if (autoStartedLiveRef.current && !(exercises?.length > 0)) {
                        discardActiveSession();
                      }
                      toast.success(`Gewicht gespeichert: ${val.toFixed(1)} kg`);
                      closeModal();
                    }}
                  >
                    Gewicht speichern
                  </Button>
                </ModalFooter>
              </>
            ) : (
              <>
            <ModalBody className="space-y-4 px-4 pt-1">
              {/* Disziplin-Wahl */}
              {!habit && (
                <div className="grid grid-cols-5 gap-1">
                  {DISCIPLINE_LIST.map((d) => {
                    const DIcon = Icons[d.icon] || Icons.Dumbbell;
                    const active = discipline === d.key;
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => handleDisciplineSwitch(d.key)}
                        className={`flex flex-col items-center gap-1 py-2 px-0.5 min-w-0 rounded-xl border text-[11px] font-semibold transition-all ${
                          active
                            ? `${d.badgeClass} shadow-sm`
                            : "border-slate-200 dark:border-neutral-800 text-slate-500 dark:text-neutral-400"
                        }`}
                      >
                        <DIcon size={16} />
                        <span className="truncate max-w-full">{d.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Split-Tag / Fokus */}
              {focusChoices.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {focusChoices.map((opt) => {
                    const active = focus === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFocus(opt)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-all active:scale-95 ${
                          active
                            ? `bg-gradient-to-r ${meta.btnGradient} text-white shadow-sm`
                            : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Freies Training: Titel */}
              {discipline === "free" && !habit && (
                <Input
                  size="sm"
                  variant="bordered"
                  placeholder="Optionaler Titel (z. B. Freeletics, Urlaubs-Workout…)"
                  value={customTitle}
                  onValueChange={setCustomTitle}
                />
              )}

              {/* Schnelle Übungen (1 kompakte Zeile pro Übung) */}
              {(discipline === "gym" || discipline === "free") && (
                <div className="space-y-2.5">
                  {/* Quick-Pick Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedExercises.map((exName) => {
                      const added = exercises.some(
                        (e) => e.name.toLowerCase() === exName.toLowerCase()
                      );
                      return (
                        <button
                          key={exName}
                          type="button"
                          onClick={() => addExercise(exName)}
                          disabled={added}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all active:scale-95 ${
                            added
                              ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-500 opacity-60"
                              : "bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200"
                          }`}
                        >
                          + {exName}
                        </button>
                      );
                    })}
                  </div>

                  {/* Eigene Übung */}
                  <div className="flex gap-1.5">
                    <Input
                      size="sm"
                      variant="bordered"
                      placeholder="Eigene Übung (z. B. Dips)…"
                      value={customExercise}
                      onValueChange={setCustomExercise}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addExercise(customExercise);
                          setCustomExercise("");
                        }
                      }}
                    />
                    <Button
                      isIconOnly
                      size="sm"
                      variant="flat"
                      onPress={() => {
                        addExercise(customExercise);
                        setCustomExercise("");
                      }}
                    >
                      <Plus size={16} />
                    </Button>
                  </div>

                  {/* Flache, offene Satz-für-Satz-Liste (ohne Box-in-Box) */}
                  {exercises.length > 0 && (
                    <div className="divide-y divide-slate-200/70 dark:divide-neutral-800">
                      {exercises.map((ex, exIdx) => (
                        <div key={ex.name} className="py-3 first:pt-1 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate block">
                                {ex.name}
                              </span>
                              {ex.lastDate && (
                                <span className="text-[10px] text-indigo-500 dark:text-indigo-400 font-medium">
                                  Vorlage vom {ex.lastDate}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => removeExercise(exIdx)}
                                aria-label="Übung entfernen"
                                className="text-slate-400 hover:text-rose-500 p-1"
                              >
                                <X size={16} />
                              </button>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                            {(ex.setList || []).map((st, setIdx) => (
                              <div
                                key={setIdx}
                                className={`flex items-center justify-between gap-1.5 py-2 first:pt-0.5 last:pb-0.5 rounded-lg transition-colors ${
                                  st.done ? "bg-emerald-500/10 px-1.5 -mx-1.5" : ""
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleSetDone(exIdx, setIdx)}
                                  aria-label={`Satz ${setIdx + 1} abhaken`}
                                  className={`w-6 h-6 rounded-lg text-[11px] font-bold shrink-0 flex items-center justify-center transition-all active:scale-90 ${
                                    st.done
                                      ? "bg-emerald-500 text-white shadow-sm"
                                      : "bg-slate-100 dark:bg-neutral-800 text-slate-400 hover:text-slate-600"
                                  }`}
                                >
                                  {st.done ? <Check size={12} strokeWidth={3} /> : `${setIdx + 1}`}
                                </button>

                                {discipline === "free" ? (
                                  /* Free training: -5 / -1 / value / +1 / +5 */
                                  <div className="flex items-center justify-between gap-1 flex-1 min-w-0">
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "reps", -5)}
                                        className="h-7 px-2 rounded-lg bg-slate-100 dark:bg-neutral-800 text-[11px] font-bold text-slate-600 dark:text-neutral-300 active:scale-90 transition-transform"
                                      >
                                        -5
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "reps", -1)}
                                        className="h-7 px-2 rounded-lg bg-slate-100 dark:bg-neutral-800 text-[11px] font-bold text-slate-600 dark:text-neutral-300 active:scale-90 transition-transform"
                                      >
                                        -1
                                      </button>
                                    </div>

                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      aria-label="Wiederholungen"
                                      value={st.reps}
                                      onChange={(e) =>
                                        updateSetField(exIdx, setIdx, "reps", e.target.value)
                                      }
                                      className="w-11 h-7 text-center bg-transparent text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none"
                                    />

                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "reps", 1)}
                                        className="h-7 px-2 rounded-lg bg-indigo-500/15 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 active:scale-90 transition-transform"
                                      >
                                        +1
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "reps", 5)}
                                        className="h-7 px-2 rounded-lg bg-indigo-500/15 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 active:scale-90 transition-transform"
                                      >
                                        +5
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  /* Gym: Wdh | kg separated by a clean vertical divider */
                                  <div className="flex items-center justify-between gap-1.5 flex-1 min-w-0">
                                    <div className="flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "reps", -1)}
                                        aria-label="Wdh -1"
                                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 flex items-center justify-center active:scale-90 transition-transform"
                                      >
                                        <Minus size={12} />
                                      </button>
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        aria-label="Wiederholungen"
                                        value={st.reps}
                                        onChange={(e) =>
                                          updateSetField(exIdx, setIdx, "reps", e.target.value)
                                        }
                                        className="w-8 h-7 text-center bg-transparent text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "reps", 1)}
                                        aria-label="Wdh +1"
                                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 flex items-center justify-center active:scale-90 transition-transform"
                                      >
                                        <Plus size={12} />
                                      </button>
                                    </div>

                                    <div className="h-4 w-px bg-slate-200 dark:bg-neutral-700/80 shrink-0" />

                                    <div className="flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "weight", -2.5)}
                                        aria-label="kg -2.5"
                                        className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center active:scale-90 transition-transform"
                                      >
                                        <Minus size={12} />
                                      </button>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        step="0.5"
                                        placeholder="0"
                                        aria-label="Gewicht in kg"
                                        value={st.weight ?? ""}
                                        onChange={(e) =>
                                          updateSetField(exIdx, setIdx, "weight", e.target.value)
                                        }
                                        className="w-10 h-7 text-center bg-transparent text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => stepSetField(exIdx, setIdx, "weight", 2.5)}
                                        aria-label="kg +2.5"
                                        className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center active:scale-90 transition-transform"
                                      >
                                        <Plus size={12} />
                                      </button>
                                      <span className="text-[10px] text-slate-400 ml-0.5">kg</span>
                                    </div>
                                  </div>
                                )}

                                <button
                                  type="button"
                                  onClick={() => removeSetFromExercise(exIdx, setIdx)}
                                  aria-label="Satz entfernen"
                                  className="text-slate-400 hover:text-rose-500 p-1 shrink-0"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => addSetToExercise(exIdx)}
                            className="w-full py-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold active:scale-[0.98] transition-transform"
                          >
                            + Satz
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Laufen / Schwimmen: Distanz & Session-Timer (antippbar zum Anpassen) */}
              {(discipline === "running" || discipline === "swimming") && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <Input
                      type="number"
                      min={0}
                      step={discipline === "running" ? "0.1" : "50"}
                      label={discipline === "running" ? "Distanz (km)" : "Distanz (m)"}
                      value={distance}
                      onValueChange={setDistance}
                      variant="bordered"
                      size="sm"
                    />
                    {isLiveMode && !editingDuration && duration === "" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setDuration(
                            String(Math.max(1, Math.round(liveElapsedSec / 60)))
                          );
                          setEditingDuration(true);
                        }}
                        className={`rounded-xl px-3 py-1.5 border ${meta.badgeClass} text-left flex flex-col justify-center active:scale-95 transition-transform`}
                      >
                        <span className="text-[10px] font-semibold opacity-85">
                          Session-Zeit (tippen)
                        </span>
                        <span className="text-sm font-bold font-mono">
                          {formatElapsed(liveElapsedSec)}
                        </span>
                      </button>
                    ) : (
                      <Input
                        type="number"
                        min={1}
                        label="Dauer (Min)"
                        value={duration}
                        onValueChange={setDuration}
                        variant="bordered"
                        size="sm"
                        autoFocus={editingDuration}
                      />
                    )}
                  </div>
                  {livePace && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-indigo-500/10 text-xs">
                      <span className="text-slate-600 dark:text-neutral-300">Pace</span>
                      <span className="font-bold text-indigo-500 dark:text-indigo-400">
                        {livePace}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Details (Dauer, RPE, Notiz) eingeklappt für schnelles Loggen */}
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-indigo-500"
              >
                {showMore ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                <span>Details (Dauer, RPE, Notiz)</span>
              </button>

              {showMore && (
                <div className="space-y-3 pt-1">
                  {discipline !== "running" && discipline !== "swimming" && (
                    <Input
                      type="number"
                      min={1}
                      label="Dauer (Minuten)"
                      value={duration}
                      onValueChange={setDuration}
                      variant="bordered"
                      size="sm"
                    />
                  )}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-slate-500 dark:text-neutral-400">
                        Belastung (RPE)
                      </span>
                      <span className="text-xs font-bold text-indigo-500">
                        {intensity}/10
                      </span>
                    </div>
                    <Slider
                      size="sm"
                      minValue={1}
                      maxValue={10}
                      step={1}
                      value={intensity}
                      onChange={setIntensity}
                      color="secondary"
                      aria-label="Intensität"
                    />
                  </div>
                  <Textarea
                    label="Notiz (optional)"
                    value={notes}
                    onValueChange={setNotes}
                    variant="bordered"
                    minRows={2}
                    maxRows={3}
                    size="sm"
                  />
                </div>
              )}
            </ModalBody>

            <ModalFooter className="flex items-center justify-between gap-2 px-4 pb-5">
              {isLiveMode ? (
                <button
                  type="button"
                  aria-label="Session verwerfen"
                  onClick={() => {
                    toast.custom(
                      (t) => (
                        <div className="w-[calc(100vw-32px)] max-w-sm rounded-2xl px-4 py-3 backdrop-blur-xl bg-white/95 dark:bg-neutral-900/95 text-slate-900 dark:text-white border border-slate-200/80 dark:border-neutral-800 shadow-xl shadow-indigo-500/15 flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold truncate">
                            Laufende Session verwerfen?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 active:scale-95 transition-transform"
                              onClick={() => toast.remove(t.id)}
                            >
                              Nein
                            </button>
                            <button
                              type="button"
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm active:scale-95 transition-transform"
                              onClick={() => {
                                toast.remove(t.id);
                                discardActiveSession();
                                const doneId = toast("Session verworfen", {
                                  id: "session-discarded",
                                  duration: 2000,
                                });
                                setTimeout(() => toast.remove(doneId), 2200);
                                closeModal();
                              }}
                            >
                              Verwerfen
                            </button>
                          </div>
                        </div>
                      ),
                      { id: "discard-session-confirm", duration: 6000 }
                    );
                  }}
                  className="p-2.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors active:scale-90"
                >
                  <Trash2 size={17} />
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                {!isLiveMode && (
                  <Button variant="light" onPress={closeModal}>
                    Abbrechen
                  </Button>
                )}
                <Button
                  className={`bg-gradient-to-r ${meta.btnGradient} text-white font-semibold shadow-md`}
                  isLoading={saving}
                  onPress={handleSave}
                >
                  {isLiveMode ? "Session beenden" : isEditMode ? "Aktualisieren" : "Speichern"}
                </Button>
              </div>
            </ModalFooter>
              </>
            )}
          </>
        )}
      </ModalContent>
    </Modal>

    <LongTimerModal
      isOpen={showLongTimerPrompt}
      elapsedSec={liveElapsedSec}
      onCancel={() => setShowLongTimerPrompt(false)}
      onConfirm={(manualMin) => {
        setShowLongTimerPrompt(false);
        handleSave(manualMin === null ? 0 : manualMin);
      }}
    />
    </>
  );
}
