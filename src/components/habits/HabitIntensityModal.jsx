// src/components/habits/HabitIntensityModal.jsx
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Input,
  Textarea,
  Chip,
} from "@nextui-org/react";
import { toast } from "react-hot-toast";
import * as Icons from "lucide-react";
import { Plus, X, ChevronDown, ChevronRight, Trophy, Check } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import SheetHandle from "../ui/SheetHandle";
import { toISO } from "../index";
import {
  DISCIPLINE_LIST,
  FREE_EXERCISES,
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
  formatBikeSpeed,
  isRepOnlyExercise,
} from "@/utils/trainingConfig";
import {
  GYM_SPLITS,
  getExercisesForDay,
  getNextSplitDay,
} from "@/utils/gymSplits";
import LongTimerModal from "../gym/LongTimerModal";
import { showConfirmToast } from "@/utils/confirmToast";
import { showPRToast } from "@/utils/prToast";

const LONG_TIMER_SEC = 90 * 60; // 1,5 Stunden

const MODAL_INPUT_CLASSNAMES = {
  inputWrapper:
    "min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none data-[hover=true]:border-slate-300 dark:data-[hover=true]:border-neutral-600 group-data-[focus=true]:border-slate-400 dark:group-data-[focus=true]:border-neutral-500",
  input: "text-sm font-medium text-slate-900 dark:text-white",
  label: "text-xs text-slate-500 dark:text-neutral-400",
};

const DISCIPLINE_UI_ACCENT = {
  gym: {
    ringFocus: "focus:ring-indigo-500/40",
    activeCell: "border-indigo-500 ring-2 ring-indigo-500/20",
    plusBtn: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/25",
    chipActive: "bg-indigo-500/20 border-indigo-500/40 text-indigo-500 opacity-60",
    templateText: "text-indigo-500 dark:text-indigo-400",
    addSetBtn: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
    softBg: "bg-indigo-500/10",
    softText: "text-indigo-500 dark:text-indigo-400",
    hoverText: "hover:text-indigo-500",
  },
  free: {
    ringFocus: "focus:ring-rose-500/40",
    activeCell: "border-rose-500 ring-2 ring-rose-500/20",
    plusBtn: "bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25",
    chipActive: "bg-rose-500/20 border-rose-500/40 text-rose-500 opacity-60",
    templateText: "text-rose-500 dark:text-rose-400",
    addSetBtn: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    softBg: "bg-rose-500/10",
    softText: "text-rose-500 dark:text-rose-400",
    hoverText: "hover:text-rose-500",
  },
  running: {
    ringFocus: "focus:ring-emerald-500/40",
    activeCell: "border-emerald-500 ring-2 ring-emerald-500/20",
    plusBtn: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25",
    chipActive: "bg-emerald-500/20 border-emerald-500/40 text-emerald-500 opacity-60",
    templateText: "text-emerald-500 dark:text-emerald-400",
    addSetBtn: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    softBg: "bg-emerald-500/10",
    softText: "text-emerald-500 dark:text-emerald-400",
    hoverText: "hover:text-emerald-500",
  },
  swimming: {
    ringFocus: "focus:ring-sky-500/40",
    activeCell: "border-sky-500 ring-2 ring-sky-500/20",
    plusBtn: "bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500/25",
    chipActive: "bg-sky-500/20 border-sky-500/40 text-sky-500 opacity-60",
    templateText: "text-sky-500 dark:text-sky-400",
    addSetBtn: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    softBg: "bg-sky-500/10",
    softText: "text-sky-500 dark:text-sky-400",
    hoverText: "hover:text-sky-500",
  },
  stretching: {
    ringFocus: "focus:ring-amber-500/40",
    activeCell: "border-amber-500 ring-2 ring-amber-500/20",
    plusBtn: "bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25",
    chipActive: "bg-amber-500/20 border-amber-500/40 text-amber-500 opacity-60",
    templateText: "text-amber-500 dark:text-amber-400",
    addSetBtn: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    softBg: "bg-amber-500/10",
    softText: "text-amber-500 dark:text-amber-400",
    hoverText: "hover:text-amber-500",
  },
  bike: {
    ringFocus: "focus:ring-fuchsia-500/40",
    activeCell: "border-fuchsia-500 ring-2 ring-fuchsia-500/20",
    plusBtn: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400 hover:bg-fuchsia-500/25",
    chipActive: "bg-fuchsia-500/20 border-fuchsia-500/40 text-fuchsia-500 opacity-60",
    templateText: "text-fuchsia-500 dark:text-fuchsia-400",
    addSetBtn: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400",
    softBg: "bg-fuchsia-500/10",
    softText: "text-fuchsia-500 dark:text-fuchsia-400",
    hoverText: "hover:text-fuchsia-500",
  },
};

export default function HabitIntensityModal({
  habit,
  isOpen,
  onClose,
  date,
  alsoIncrement = false,
  presetDiscipline = null,
  presetFocus = null,
  presetExercise = null,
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
    hasTestDayForSplitInMonth,
    isSplitTestDue,
    logTestDay,
    detectSessionPRs,
    bodyWeights,
    logBodyWeight,
    exercisePrefs,
    addCustomExercise,
  } = useContext(AppContext);
  const targetDate = date || activeDate || new Date();
  const targetISO = editSession?.date || toISO(targetDate);
  const todayISO = toISO(new Date());
  const isEditMode = !!editSession;
  const isLiveMode = !isEditMode && (resumeActiveSession || targetISO === todayISO);
  const isGenericQuickStart = !habit && !presetDiscipline && !resumeActiveSession && !editSession;
  const isPlannedTestToday = isDateInTestWeek(targetISO);

  const initialDiscipline = useMemo(
    () =>
      presetDiscipline || (habit ? getDisciplineMeta(habit).key : "gym"),
    [habit, presetDiscipline]
  );

  const [discipline, setDiscipline] = useState(initialDiscipline);
  const [intensity, setIntensity] = useState(null);
  const [duration, setDuration] = useState("");
  const [distance, setDistance] = useState("");
  const [focus, setFocus] = useState("");
  const [environment, setEnvironment] = useState("outdoor");
  const [customTitle, setCustomTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [exercises, setExercises] = useState([]);
  const [customExercise, setCustomExercise] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [editingDuration, setEditingDuration] = useState(false);
  const [editingDistance, setEditingDistance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [liveStarted, setLiveStarted] = useState(false);
  const [showBodyWeight, setShowBodyWeight] = useState(false);
  const [editingBw, setEditingBw] = useState(false);
  const [bwInput, setBwInput] = useState("");
  const [bwDirty, setBwDirty] = useState(false);
  const [showLongTimerPrompt, setShowLongTimerPrompt] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [activeSetCell, setActiveSetCell] = useState(null);
  const [editingSetCell, setEditingSetCell] = useState(null);
  const [showMoreExercises, setShowMoreExercises] = useState(false);
  const [showCustomExerciseInput, setShowCustomExerciseInput] = useState(false);
  const [liveSyncState, setLiveSyncState] = useState("idle");
  const moreExRef = useRef(null);
  const syncStatusTimerRef = useRef(null);

  useEffect(() => {
    if (!showMoreExercises) return;
    const onPointerDown = (e) => {
      if (moreExRef.current && !moreExRef.current.contains(e.target)) {
        setShowMoreExercises(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showMoreExercises]);

  useEffect(() => {
    if (!isOpen) {
      setModalVisible(false);
      setActiveSetCell(null);
      setEditingSetCell(null);
      setShowMoreExercises(false);
      setShowCustomExerciseInput(false);
      return;
    }
    if (isLiveMode && !resumeActiveSession && !isEditMode && !isGenericQuickStart) {
      const t = setTimeout(() => setModalVisible(true), 340);
      return () => clearTimeout(t);
    }
    setModalVisible(true);
  }, [isOpen, isLiveMode, resumeActiveSession, isEditMode, isGenericQuickStart]);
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
  const accentUi = DISCIPLINE_UI_ACCENT[discipline] || DISCIPLINE_UI_ACCENT.gym;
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
    const repOnly = disc === "free" || isRepOnlyExercise(exerciseName);
    for (const s of sessions || []) {
      const match = (s.exercises || []).find(
        (ex) => ex.name?.toLowerCase() === exerciseName.toLowerCase()
      );
      if (match) {
        if (Array.isArray(match.setList) && match.setList.length > 0) {
          // Find last non-empty weight in that exercise as fallback
          let lastW = "";
          if (!repOnly) {
            for (const st of match.setList) {
              if (st.weight !== "" && st.weight != null) lastW = st.weight;
            }
          }
          return match.setList.map((st) => ({
            reps: st.reps ?? 10,
            weight: repOnly
              ? ""
              : st.weight !== "" && st.weight != null
                ? st.weight
                : lastW,
            done: false,
          }));
        }
        const count = Math.max(1, Number(match.sets || (disc === "free" ? 1 : 3)));
        return Array.from({ length: count }, () => ({
          reps: match.reps ?? (disc === "free" ? 25 : 10),
          weight: repOnly ? "" : (match.weight ?? ""),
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
    } catch { }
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
      setIntensity(editSession.intensity ?? null);
      setDuration(editSession.duration ? String(editSession.duration) : "");
      setDistance(editSession.distance != null ? String(editSession.distance) : "");
      setEnvironment(editSession.environment || "outdoor");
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
      setIntensity(activeSession.intensity ?? null);
      setDuration(activeSession.duration ? String(activeSession.duration) : "");
      setDistance(activeSession.distance != null ? String(activeSession.distance) : "");
      setEnvironment(activeSession.environment || "outdoor");
      setNotes(activeSession.notes || "");
      setCustomExercise("");
      setShowMore(false);
      setEditingDuration(false);
      setLiveStarted(true);
      return;
    }

    const disc =
      presetDiscipline || (habit ? getDisciplineMeta(habit).key : "gym");
    setDiscipline(disc);

    const last = (sessions || []).find((s) =>
      habit?.id ? String(s.habit_id) === String(habit.id) : s.discipline === disc
    );

    const dMeta = getDisciplineMeta(disc);
    const initIntensity = null;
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

    const initExercises = presetExercise
      ? [
        {
          name: presetExercise,
          setList: getLastExerciseSets(presetExercise, disc),
          lastDate: getLastExerciseDate(presetExercise),
        },
      ]
      : [];

    setIntensity(initIntensity);
    setDuration(initDuration);
    setDistance(initDistance);
    setFocus(defaultFocus);
    setEnvironment(last?.environment || "outdoor");
    setCustomTitle("");
    setExercises(initExercises);
    if (initExercises.length > 0) {
      setActiveSetCell({ exIdx: 0, setIdx: 0, field: "reps" });
    }
    setCustomExercise("");
    setNotes("");
    setShowMore(false);
    setShowBodyWeight(false);
    setEditingBw(false);
    setEditingDuration(false);
    setEditingDistance(false);
    const sortedBw = Array.isArray(bodyWeights)
      ? [...bodyWeights].sort((a, b) =>
        String(a.date || "").localeCompare(String(b.date || ""))
      )
      : [];
    const latestBw =
      sortedBw.length > 0 ? sortedBw[sortedBw.length - 1]?.weight : null;
    setBwInput(latestBw != null ? String(latestBw) : "");
    setBwDirty(false);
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
      if (isGenericQuickStart) {
        setLiveStarted(false);
        setLiveElapsedSec(0);
      } else {
        setLiveStarted(true);
        autoStartedLiveRef.current = true;
        startOrUpdateActiveSession({
          id: `live_${Date.now()}`,
          startedAt: Date.now(),
          date: targetISO,
          discipline: disc,
          focus: defaultFocus,
          customTitle: "",
          exercises: initExercises,
          intensity: initIntensity,
          duration: "",
          distance: initDistance ? Number(initDistance) : null,
          notes: "",
        });
      }
    } else {
      setLiveStarted(false);
    }
  }, [isOpen]);

  // Auto-sync every change to activeSession when in live mode
  useEffect(() => {
    if (!isOpen || !isLiveMode || !liveStarted) return;
    const isSameRoutineDiscipline =
      Boolean(habit?.id) && discipline === getDisciplineMeta(habit).key;
    const resolvedName =
      (isSameRoutineDiscipline && habit?.name) ||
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
      habit_id: isSameRoutineDiscipline ? habit.id : null,
      discipline,
      focus,
      customTitle,
      habit_name: resolvedName,
      exercises,
      intensity: intensity != null ? Number(intensity) : null,
      duration: duration ? Number(duration) : "",
      distance:
        discipline === "running" ||
          discipline === "swimming" ||
          discipline === "bike"
          ? Number(distance) || 0
          : null,
      environment: discipline === "running" ? environment : null,
      notes,
    }));

    setLiveSyncState("saving");
    if (syncStatusTimerRef.current) clearTimeout(syncStatusTimerRef.current);
    syncStatusTimerRef.current = setTimeout(() => {
      setLiveSyncState("saved");
    }, 350);
  }, [
    isOpen,
    isLiveMode,
    discipline,
    focus,
    environment,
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

  useEffect(() => {
    return () => {
      if (syncStatusTimerRef.current) clearTimeout(syncStatusTimerRef.current);
    };
  }, []);

  const exerciseBestMap = useMemo(() => {
    const map = new Map();
    for (const s of sessions || []) {
      if (editSession?.id && String(s.id) === String(editSession.id)) continue;
      for (const ex of s.exercises || []) {
        if (!ex?.name) continue;
        const key = ex.name.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, { maxWeight: 0, maxReps: 0 });
        }
        const entry = map.get(key);
        const list =
          Array.isArray(ex.setList) && ex.setList.length > 0
            ? ex.setList
            : [{ reps: ex.reps, weight: ex.weight }];
        for (const st of list) {
          const w = Number(st.weight || 0);
          const r = Number(st.reps || 0);
          if (w > entry.maxWeight) entry.maxWeight = w;
          if (r > entry.maxReps) entry.maxReps = r;
        }
      }
    }
    return map;
  }, [sessions, editSession?.id]);

  const getLastExerciseSummary = (exerciseName) => {
    if (!exerciseName) return null;
    const lower = exerciseName.toLowerCase();
    const repOnly = discipline === "free" || isRepOnlyExercise(exerciseName);
    for (const s of sessions || []) {
      if (editSession && String(s.id) === String(editSession.id)) continue;
      const match = (s.exercises || []).find(
        (ex) => ex.name?.toLowerCase() === lower
      );
      if (!match) continue;
      const list =
        Array.isArray(match.setList) && match.setList.length > 0
          ? match.setList
          : [{ reps: match.reps, weight: match.weight }];
      const best = list.reduce((acc, st) => {
        const w = repOnly ? 0 : Number(st?.weight || 0);
        const r = Number(st?.reps || 0);
        const aw = repOnly ? 0 : Number(acc?.weight || 0);
        const ar = Number(acc?.reps || 0);
        return w > aw || (w === aw && r > ar) ? st : acc;
      }, list[0]);
      const bw = repOnly ? 0 : Number(best?.weight || 0);
      const br = Number(best?.reps || 0);
      if (bw > 0 && br > 0) return `${br}×${bw} kg`;
      if (br > 0) return `${br} Wdh`;
      return null;
    }
    return null;
  };

  const addExercise = (name, { saveCustom = false } = {}) => {
    const clean = name.trim();
    if (!clean) return;
    if (saveCustom && (discipline === "gym" || discipline === "free")) {
      const baseList =
        discipline === "gym" ? getExercisesForDay(focus) : FREE_EXERCISES;
      const inBase = baseList.some((x) => x.toLowerCase() === clean.toLowerCase());
      if (!inBase) {
        addCustomExercise?.(discipline, clean);
      }
    }
    if (exercises.some((e) => e.name.toLowerCase() === clean.toLowerCase())) return;
    const setList = getLastExerciseSets(clean, discipline);
    const lastDate = getLastExerciseDate(clean);
    setExercises((list) => [{ name: clean, setList, lastDate }, ...list]);
    setActiveSetCell({ exIdx: 0, setIdx: 0, field: "reps" });
  };


  const addSetToExercise = (exIdx) => {
    const newIdx = exercises[exIdx]?.setList?.length || 0;
    setExercises((list) =>
      list.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.setList[ex.setList.length - 1] || { reps: 10, weight: "" };
        return { ...ex, setList: [...ex.setList, { ...last, done: false }] };
      })
    );
    setActiveSetCell({ exIdx, setIdx: newIdx, field: "reps" });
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

  const renderSetField = (
    exIdx,
    setIdx,
    field,
    st,
    { ariaLabel, decimal = false, placeholder, unit } = {}
  ) => {
    const isCellActive =
      activeSetCell?.exIdx === exIdx &&
      activeSetCell?.setIdx === setIdx &&
      activeSetCell?.field === field;
    const isCellEditing =
      editingSetCell?.exIdx === exIdx &&
      editingSetCell?.setIdx === setIdx &&
      editingSetCell?.field === field;

    const displayVal =
      st[field] !== "" && st[field] != null ? st[field] : placeholder ?? "0";

    if (!isCellActive) {
      return (
        <button
          type="button"
          onClick={() => {
            setEditingSetCell(null);
            setActiveSetCell({ exIdx, setIdx, field });
          }}
          aria-label={ariaLabel}
          className="h-10 px-2.5 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 flex items-center justify-center gap-1 flex-1 min-w-[60px] active:scale-[0.98] transition-all"
        >
          <span
            className={`text-sm font-bold tabular-nums ${st[field] !== "" && st[field] != null
              ? "text-slate-900 dark:text-white"
              : "text-slate-400"
              }`}
          >
            {displayVal}
          </span>
          {unit && (
            <span className="text-[10px] font-medium text-slate-400 select-none">
              {unit}
            </span>
          )}
        </button>
      );
    }

    return (
      <div
        className={`h-10 flex items-center rounded-xl border bg-white dark:bg-neutral-900 p-1 gap-1 flex-[2.6] min-w-[164px] transition-all ${accentUi.activeCell}`}
      >
        {[-5, -1].map((delta) => (
          <button
            key={delta}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => stepSetField(exIdx, setIdx, field, delta)}
            aria-label={`${ariaLabel} ${delta}`}
            className="h-8 w-8 shrink-0 rounded-lg bg-slate-100 dark:bg-neutral-800 text-xs font-bold text-slate-600 dark:text-neutral-300 active:scale-90 transition-all"
          >
            {delta}
          </button>
        ))}

        {isCellEditing ? (
          <input
            type="number"
            inputMode={decimal ? "decimal" : "numeric"}
            step={decimal ? "0.5" : undefined}
            placeholder={placeholder}
            aria-label={ariaLabel}
            autoFocus
            value={st[field] ?? ""}
            onBlur={() => setEditingSetCell(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                setEditingSetCell(null);
              }
            }}
            onChange={(e) => updateSetField(exIdx, setIdx, field, e.target.value)}
            className="flex-1 min-w-[34px] h-8 text-center bg-transparent text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingSetCell({ exIdx, setIdx, field })}
            aria-label={`${ariaLabel} direkt eingeben`}
            title="Tippen für Zahleneingabe"
            className="flex-1 min-w-[34px] h-8 flex items-center justify-center gap-0.5 rounded-md hover:bg-slate-50 dark:hover:bg-neutral-800/60"
          >
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {displayVal}
            </span>
          </button>
        )}

        {[1, 5].map((delta) => (
          <button
            key={delta}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => stepSetField(exIdx, setIdx, field, delta)}
            aria-label={`${ariaLabel} +${delta}`}
            className={`h-8 w-8 shrink-0 rounded-lg text-xs font-bold active:scale-90 transition-all ${accentUi.plusBtn}`}
          >
            +{delta}
          </button>
        ))}
      </div>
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

  const lastSplitSession = useMemo(() => {
    if (discipline !== "gym" && discipline !== "free") return null;
    const focusLower = String(focus || "").trim().toLowerCase();
    return (
      (sessions || []).find((s) => {
        if (s.discipline !== discipline) return false;
        if (!Array.isArray(s.exercises) || s.exercises.length === 0) return false;
        if (focusLower) {
          return String(s.focus || "").trim().toLowerCase() === focusLower;
        }
        return true;
      }) || null
    );
  }, [sessions, discipline, focus]);

  const loadLastSplitWorkout = () => {
    if (!lastSplitSession?.exercises?.length) return;
    const loaded = lastSplitSession.exercises
      .filter((ex) => ex?.name)
      .map((ex) => ({
        name: ex.name.trim(),
        setList: getLastExerciseSets(ex.name.trim(), discipline),
        lastDate: lastSplitSession.date || getLastExerciseDate(ex.name.trim()),
      }));
    if (loaded.length === 0) return;
    setExercises(loaded);
    setActiveSetCell({ exIdx: 0, setIdx: 0, field: "reps" });
  };

  const suggestedExercises = useMemo(() => {
    if (discipline !== "gym" && discipline !== "free") return [];
    const baseList =
      discipline === "gym" ? getExercisesForDay(focus) : FREE_EXERCISES;
    const customList = exercisePrefs?.custom?.[discipline] || [];
    const lastList = (lastSplitSession?.exercises || []).map((e) => e?.name).filter(Boolean);
    const hiddenSet = new Set(
      (exercisePrefs?.hidden?.[discipline] || []).map((x) => x.toLowerCase())
    );

    const seen = new Set();
    const combined = [];
    for (const name of [...lastList, ...baseList, ...customList]) {
      const key = String(name).trim().toLowerCase();
      if (!key || seen.has(key) || hiddenSet.has(key)) continue;
      seen.add(key);
      combined.push(String(name).trim());
    }

    // Reihenfolge vom letzten gleichen Split-Tag exakt beibehalten
    const lastOrderMap = new Map();
    lastList.forEach((name, i) => {
      const k = String(name).trim().toLowerCase();
      if (k && !lastOrderMap.has(k)) lastOrderMap.set(k, i);
    });

    // Häufigkeit bevorzugt für den gleichen Split-Tag zählen
    const focusLower = String(focus || "").trim().toLowerCase();
    const freqMap = new Map();
    for (const s of sessions || []) {
      if (s.discipline !== discipline) continue;
      const sameFocus =
        !focusLower || String(s.focus || "").trim().toLowerCase() === focusLower;
      const weight = sameFocus ? 3 : 1;
      for (const ex of s.exercises || []) {
        const k = String(ex.name || "").trim().toLowerCase();
        if (k) freqMap.set(k, (freqMap.get(k) || 0) + weight);
      }
    }

    return combined
      .map((name, idx) => {
        const k = name.toLowerCase();
        return {
          name,
          idx,
          lastOrder: lastOrderMap.has(k) ? lastOrderMap.get(k) : Infinity,
          freq: freqMap.get(k) || 0,
        };
      })
      .sort(
        (a, b) =>
          a.lastOrder - b.lastOrder || b.freq - a.freq || a.idx - b.idx
      )
      .map((x) => x.name);
  }, [discipline, focus, exercisePrefs, sessions, lastSplitSession]);

  const quickLimit = Number(exercisePrefs?.quickLimit ?? 6);

  const effectiveDuration = useMemo(() => {
    if (duration !== "" && Number(duration) > 0) return Number(duration);
    if (isLiveMode && liveElapsedSec > 0) return liveElapsedSec / 60;
    return 0;
  }, [duration, isLiveMode, liveElapsedSec]);

  const livePace = useMemo(() => {
    if (discipline === "running") return formatPace(distance, effectiveDuration);
    if (discipline === "swimming") return formatSwimPace(distance, effectiveDuration);
    if (discipline === "bike") return formatBikeSpeed(distance, effectiveDuration);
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

      const isSameRoutineDiscipline =
        Boolean(habit?.id) && discipline === getDisciplineMeta(habit).key;

      const resolvedName =
        (isSameRoutineDiscipline && habit?.name) ||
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
        habit_id: isSameRoutineDiscipline ? habit.id : null,
        habit_name: resolvedName,
        discipline,
        intensity: intensity != null ? Number(intensity) : null,
        duration: effectiveDur,
        distance:
          discipline === "running" ||
            discipline === "swimming" ||
            discipline === "bike"
            ? Number(distance) || 0
            : null,
        environment: discipline === "running" ? environment : null,
        focus,
        notes: notes.trim(),
        exercises: cleanExercises,
        date: iso,
      };

      if (bwDirty && bwInput) {
        const bwVal = Number(String(bwInput).replace(",", "."));
        if (bwVal > 0 && !Number.isNaN(bwVal)) {
          await logBodyWeight(bwVal, iso);
        }
      }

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
        // Automatisch 1 Testtag pro Split im Monat (egal wann) oder wenn explizit als Testwoche geplant
        const splitName = focus || meta.label;
        const shouldLogTest =
          isPlannedTestToday ||
          (discipline === "gym" &&
            Boolean(focus) &&
            !hasTestDayForSplitInMonth(iso, splitName));
        if (shouldLogTest) {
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
        if (prs.length > 0) showPRToast(prs);
      } else {
        onClose();
        const saved = await logSession(payload);
        if (alsoIncrement && isSameRoutineDiscipline && habit?.id) {
          await increment(habit.id, targetDate);
        }
        toast.success(`${resolvedName} gespeichert`);
        const prs = detectSessionPRs ? detectSessionPRs(saved || payload, sessions) : [];
        if (prs.length > 0) showPRToast(prs);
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
        isOpen={modalVisible}
        onOpenChange={(open) => {
          if (!open) {
            setModalVisible(false);
            onClose();
          }
        }}
        hideCloseButton
        placement="bottom-center"
        backdrop="blur"
        scrollBehavior="inside"
        motionProps={{
          variants: {
            enter: {
              y: 0,
              opacity: 1,
              transition: {
                duration: 0.34,
                ease: [0.22, 1, 0.36, 1],
              },
            },
            exit: {
              y: 28,
              opacity: 0,
              transition: {
                duration: 0.22,
                ease: [0.4, 0, 1, 1],
              },
            },
          },
        }}
        className="max-w-full sm:max-w-lg m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh]">
          {(closeModal) => (
            <>
              <SheetHandle onClose={closeModal} />
              <ModalHeader className="flex items-center justify-between gap-2 px-4 pt-2 pb-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2 rounded-xl border shrink-0 ${meta.badgeClass}`}>
                    <IconComp size={18} />
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white truncate">
                    {isEditMode
                      ? "Einheit bearbeiten"
                      : habit?.name && discipline === getDisciplineMeta(habit).key
                        ? habit.name
                        : discipline === "free"
                          ? "Freies Training"
                          : meta.label}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!isEditMode &&
                    discipline === "gym" &&
                    Boolean(focus) &&
                    isSplitTestDue?.(targetISO, focus) && (
                      <span
                        title={`Testtag fällig (${focus})`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[10px] font-bold leading-none"
                      >
                        <Trophy size={10} />
                        <span>Testtag</span>
                      </span>
                    )}
                  {isLiveMode && liveStarted && (
                    <>
                      {liveSyncState !== "idle" && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold transition-opacity ${liveSyncState === "saved"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-400 dark:text-neutral-500"
                            }`}
                        >
                          {liveSyncState === "saved" && <Check size={11} />}
                          <span>
                            {liveSyncState === "saved" ? "Gespeichert" : "Speichert…"}
                          </span>
                        </span>
                      )}
                      <span
                        className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-full border ${meta.badgeClass}`}
                      >
                        {formatElapsed(liveElapsedSec)}
                      </span>
                    </>
                  )}
                </div>
              </ModalHeader>

              <ModalBody className="space-y-3 px-4 pt-0 pb-2">
                {/* Trainingsart-Bereich (Disziplin + Split / Laufart / Fokus als eigene Einheit) */}
                <div className="rounded-2xl bg-slate-100/75 dark:bg-neutral-800/55 p-2.5 space-y-2.5">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {DISCIPLINE_LIST.map((d) => {
                      const DIcon = Icons[d.icon] || Icons.Dumbbell;
                      const active = discipline === d.key;
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => handleDisciplineSwitch(d.key)}
                          className={`shrink-0 w-[calc((100%-16px)/5)] flex flex-col items-center gap-1 py-2 px-0.5 min-w-0 rounded-xl border text-[11px] font-semibold transition-all active:scale-95 ${active
                            ? `bg-gradient-to-br ${d.btnGradient} text-white border-transparent shadow-md`
                            : "bg-white/75 dark:bg-neutral-900/50 border-slate-200/80 dark:border-neutral-700/60 text-slate-500 dark:text-neutral-400"
                            }`}
                        >
                          <DIcon size={16} />
                          <span className="truncate max-w-full">
                            {d.key === "running"
                              ? "Run"
                              : d.key === "swimming"
                                ? "Swim"
                                : d.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {focusChoices.length > 0 && (
                    <div
                      style={{
                        maskImage:
                          "linear-gradient(to right, black calc(100% - 16px), transparent)",
                        WebkitMaskImage:
                          "linear-gradient(to right, black calc(100% - 16px), transparent)",
                      }}
                      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-4"
                    >
                      {focusChoices.map((opt) => {
                        const active = focus === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setFocus(opt)}
                            className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1.5 transition-all active:scale-95 ${active
                              ? `${meta.badgeClass} font-semibold shadow-sm`
                              : "bg-white dark:bg-neutral-900/70 border-slate-200 dark:border-neutral-700 font-medium text-slate-600 dark:text-neutral-300"
                              }`}
                          >
                            {active && (
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass} shrink-0`} />
                            )}
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Schnelle Übungen (sticky beim Scrollen, klar getrennt vom Split) */}
                {(discipline === "gym" || discipline === "free") && (() => {
                  const addedSet = new Set(
                    exercises.map((e) => e.name.toLowerCase())
                  );
                  const availableAll = suggestedExercises.filter(
                    (name) => !addedSet.has(name.toLowerCase())
                  );
                  const stripItems =
                    quickLimit === -1
                      ? availableAll
                      : quickLimit === 0
                        ? []
                        : availableAll.slice(0, quickLimit);
                  const dropdownItems =
                    quickLimit === -1
                      ? []
                      : quickLimit === 0
                        ? availableAll
                        : availableAll.slice(quickLimit);

                  return (
                    <div className="space-y-1.5">
                      <div
                        ref={moreExRef}
                        className="sticky top-0 z-20 -mx-4 px-4 pt-1.5 pb-1.5 bg-white dark:bg-neutral-900 space-y-2"
                      >
                        <div className="flex items-center gap-1.5">
                          {stripItems.length > 0 && (
                            <div
                              style={{
                                maskImage:
                                  "linear-gradient(to right, black calc(100% - 20px), transparent)",
                                WebkitMaskImage:
                                  "linear-gradient(to right, black calc(100% - 20px), transparent)",
                              }}
                              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5 pr-5"
                            >
                              {stripItems.map((exName) => (
                                <button
                                  key={exName}
                                  type="button"
                                  onClick={() => addExercise(exName)}
                                  className="shrink-0 whitespace-nowrap h-8 px-2.5 rounded-xl text-xs font-medium border bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-700/80 active:scale-95 transition-all inline-flex items-center"
                                >
                                  + {exName}
                                </button>
                              ))}
                            </div>
                          )}

                          {dropdownItems.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowCustomExerciseInput(false);
                                setShowMoreExercises((v) => !v);
                              }}
                              aria-label="Weitere Übungen"
                              aria-expanded={showMoreExercises}
                              className={`h-8 px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1 transition-all active:scale-95 ${stripItems.length === 0 ? "flex-1 justify-between px-3" : "shrink-0"
                                } ${showMoreExercises
                                  ? accentUi.chipActive
                                  : "bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                                }`}
                            >
                              <span>
                                {stripItems.length === 0
                                  ? `Übung wählen (${dropdownItems.length})`
                                  : `+${dropdownItems.length}`}
                              </span>
                              <ChevronDown
                                size={13}
                                className={`transition-transform ${showMoreExercises ? "rotate-180" : ""
                                  }`}
                              />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreExercises(false);
                              setShowCustomExerciseInput((v) => !v);
                            }}
                            aria-label="Eigene Übung anlegen"
                            aria-expanded={showCustomExerciseInput}
                            className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 transition-all active:scale-95 ${showCustomExerciseInput
                              ? accentUi.chipActive
                              : "bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                              }`}
                          >
                            <Plus
                              size={15}
                              className={`transition-transform ${showCustomExerciseInput ? "rotate-45" : ""
                                }`}
                            />
                          </button>
                        </div>

                        {showMoreExercises && dropdownItems.length > 0 && (
                          <div className="animate-exercise-expand">
                            <div className="max-h-56 overflow-y-auto overscroll-contain pr-0.5 pb-1">
                              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                                {dropdownItems.map((exName) => (
                                  <button
                                    key={exName}
                                    type="button"
                                    onClick={() => {
                                      addExercise(exName);
                                      setShowMoreExercises(false);
                                    }}
                                    className="w-full h-8 px-2.5 rounded-xl text-xs font-medium border bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-700/80 active:scale-95 transition-all flex items-center text-left"
                                  >
                                    <span className="truncate">+ {exName}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {showCustomExerciseInput && (
                          <div className="animate-exercise-expand">
                            <div className="flex items-center gap-1.5 pt-0.5">
                              <Input
                                size="sm"
                                variant="bordered"
                                autoFocus
                                placeholder="Neue Übung (z. B. Dips)…"
                                value={customExercise}
                                onValueChange={setCustomExercise}
                                classNames={MODAL_INPUT_CLASSNAMES}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    if (customExercise.trim()) {
                                      addExercise(customExercise, { saveCustom: true });
                                      setCustomExercise("");
                                      setShowCustomExerciseInput(false);
                                    }
                                  }
                                }}
                                className="flex-1 min-w-0"
                              />
                              <Button
                                size="sm"
                                variant="flat"
                                onPress={() => {
                                  if (!customExercise.trim()) return;
                                  addExercise(customExercise, { saveCustom: true });
                                  setCustomExercise("");
                                  setShowCustomExerciseInput(false);
                                }}
                                className="shrink-0 font-semibold"
                              >
                                Hinzufügen
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 1-Tap Übernahme vom letzten gleichen Split-Tag */}
                      {exercises.length === 0 && lastSplitSession?.exercises?.length > 0 && (
                        <button
                          type="button"
                          onClick={loadLastSplitWorkout}
                          className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-between gap-2 active:scale-[0.98] transition-all ${accentUi.chipActive}`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Icons.Zap size={13} className="shrink-0" />
                            <span className="truncate">
                              Letztes {focus || meta.label}-Workout laden
                            </span>
                          </span>
                          <span className="text-[11px] opacity-80 shrink-0 tabular-nums">
                            {lastSplitSession.exercises.length} Übungen
                          </span>
                        </button>
                      )}

                      {/* Flache, offene Satz-für-Satz-Liste (ohne Box-in-Box) */}
                      {exercises.length > 0 && (
                        <div className="divide-y divide-slate-200/70 dark:divide-neutral-800">
                          {exercises.map((ex, exIdx) => {
                            const lastSummary = !isEditMode
                              ? getLastExerciseSummary(ex.name)
                              : null;
                            return (
                              <div key={ex.name} className="animate-exercise-expand">
                                <div className="py-2.5 first:pt-0.5 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-baseline gap-2 min-w-0">
                                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                        {ex.name}
                                      </span>
                                      {lastSummary && (
                                        <span className="text-[11px] font-medium text-slate-400 dark:text-neutral-500 shrink-0 tabular-nums">
                                          Zuletzt {lastSummary}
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

                                  <div className="space-y-1.5">
                                    {(() => {
                                      const repOnly =
                                        discipline === "free" ||
                                        isRepOnlyExercise(ex.name);
                                      const hist = exerciseBestMap.get(
                                        ex.name.trim().toLowerCase()
                                      );
                                      let runningMaxW = repOnly
                                        ? 0
                                        : hist?.maxWeight || 0;
                                      let runningMaxReps = hist?.maxReps || 0;

                                      return (ex.setList || []).map((st, setIdx) => {
                                        const curW = repOnly
                                          ? 0
                                          : Number(st.weight || 0);
                                        const curR = Number(st.reps || 0);
                                        let isSetPR = false;

                                        if (hist && curR > 0) {
                                          if (
                                            !repOnly &&
                                            curW > 0 &&
                                            runningMaxW > 0 &&
                                            curW > runningMaxW
                                          ) {
                                            isSetPR = true;
                                            runningMaxW = curW;
                                          } else if (
                                            (repOnly ||
                                              (curW === 0 &&
                                                (hist.maxWeight || 0) === 0)) &&
                                            runningMaxReps > 0 &&
                                            curR > runningMaxReps
                                          ) {
                                            isSetPR = true;
                                            runningMaxReps = curR;
                                          }
                                        }

                                        return (
                                          <div
                                            key={setIdx}
                                            className="flex items-center gap-1.5"
                                          >
                                            <span className="w-4 text-[11px] font-semibold tabular-nums text-slate-400 text-center shrink-0">
                                              {setIdx + 1}.
                                            </span>

                                            {renderSetField(exIdx, setIdx, "reps", st, {
                                              ariaLabel: "Wiederholungen",
                                              unit: "Wdh",
                                            })}

                                            {!repOnly &&
                                              renderSetField(exIdx, setIdx, "weight", st, {
                                                ariaLabel: "Gewicht in kg",
                                                decimal: true,
                                                placeholder: "0",
                                                unit: "kg",
                                              })}

                                            {isSetPR && (
                                              <span
                                                title="Neuer PR!"
                                                aria-label="Neuer PR!"
                                                className="h-10 inline-flex items-center justify-center gap-1 px-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[10px] font-extrabold leading-none shrink-0"
                                              >
                                                <Trophy size={11} />
                                                <span>PR</span>
                                              </span>
                                            )}

                                            <button
                                              type="button"
                                              onClick={() => removeSetFromExercise(exIdx, setIdx)}
                                              aria-label="Satz entfernen"
                                              className="w-5 text-slate-400 hover:text-rose-500 p-0.5 flex items-center justify-center shrink-0"
                                            >
                                              <X size={13} />
                                            </button>
                                          </div>
                                        );
                                      });
                                    })()}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => addSetToExercise(exIdx)}
                                    className={`w-full py-2.5 rounded-xl text-xs font-semibold active:scale-[0.98] transition-transform ${accentUi.addSetBtn}`}
                                  >
                                    + Satz
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Laufen / Schwimmen: Distanz & Session-Timer (antippbar zum Anpassen) */}
                {(discipline === "running" ||
                  discipline === "swimming" ||
                  discipline === "bike") && (
                    <div className="space-y-2.5">
                      {discipline === "running" && (
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-neutral-800">
                          {[
                            { key: "outdoor", label: "Outdoor" },
                            { key: "treadmill", label: "Laufband" },
                          ].map((env) => (
                            <button
                              key={env.key}
                              type="button"
                              onClick={() => setEnvironment(env.key)}
                              className={`h-8 rounded-lg text-xs font-semibold transition-all ${environment === env.key
                                ? "bg-white dark:bg-neutral-900 text-emerald-600 dark:text-emerald-400 shadow-sm"
                                : "text-slate-500 dark:text-neutral-400"
                                }`}
                            >
                              {env.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2.5">
                        {!editingDistance ? (
                          <button
                            type="button"
                            onClick={() => setEditingDistance(true)}
                            className={`rounded-xl px-3 py-1.5 border ${meta.badgeClass} text-left flex flex-col justify-center active:scale-95 transition-transform`}
                          >
                            <span className="text-[10px] font-semibold opacity-85">
                              {discipline === "running" || discipline === "bike"
                                ? "Distanz (tippen)"
                                : "Distanz (tippen)"}
                            </span>
                            <span className="text-sm font-bold font-mono tabular-nums">
                              {distance !== "" && Number(distance) > 0
                                ? `${distance} ${discipline === "running" || discipline === "bike"
                                  ? "km"
                                  : "m"
                                }`
                                : `0 ${discipline === "running" || discipline === "bike"
                                  ? "km"
                                  : "m"
                                }`}
                            </span>
                          </button>
                        ) : (
                          <Input
                            type="number"
                            min={0}
                            step={
                              discipline === "running" || discipline === "bike"
                                ? "0.1"
                                : "50"
                            }
                            label={
                              discipline === "running" || discipline === "bike"
                                ? "Distanz (km)"
                                : "Distanz (m)"
                            }
                            labelPlacement="outside"
                            value={distance}
                            onValueChange={setDistance}
                            autoFocus
                            onBlur={() => setEditingDistance(false)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") setEditingDistance(false);
                            }}
                            variant="bordered"
                            size="sm"
                            classNames={MODAL_INPUT_CLASSNAMES}
                          />
                        )}
                        {!editingDuration ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (isLiveMode && duration === "") {
                                setDuration(
                                  String(Math.max(1, Math.round(liveElapsedSec / 60)))
                                );
                              }
                              setEditingDuration(true);
                            }}
                            className={`rounded-xl px-3 py-1.5 border ${meta.badgeClass} text-left flex flex-col justify-center active:scale-95 transition-transform`}
                          >
                            <span className="text-[10px] font-semibold opacity-85">
                              {isLiveMode && duration === ""
                                ? "Session-Zeit (tippen)"
                                : "Dauer (tippen)"}
                            </span>
                            <span className="text-sm font-bold font-mono tabular-nums">
                              {duration !== "" && Number(duration) > 0
                                ? `${duration} min`
                                : isLiveMode
                                  ? formatElapsed(liveElapsedSec)
                                  : "0 min"}
                            </span>
                          </button>
                        ) : (
                          <Input
                            type="number"
                            min={1}
                            label="Dauer (Min)"
                            labelPlacement="outside"
                            value={duration}
                            onValueChange={setDuration}
                            autoFocus
                            onBlur={() => setEditingDuration(false)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") setEditingDuration(false);
                            }}
                            variant="bordered"
                            size="sm"
                            classNames={MODAL_INPUT_CLASSNAMES}
                          />
                        )}
                      </div>
                      {livePace && (
                        <div className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs ${accentUi.softBg}`}>
                          <span className="text-slate-600 dark:text-neutral-300">
                            {discipline === "bike" ? "Geschwindigkeit" : "Pace"}
                          </span>
                          <span className={`font-bold ${accentUi.softText}`}>
                            {livePace}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                {/* Details eingeklappt für schnelles Loggen */}
                <button
                  type="button"
                  onClick={() => setShowMore((v) => !v)}
                  className={`flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-neutral-400 ${accentUi.hoverText}`}
                >
                  <ChevronRight
                    size={14}
                    className={`transition-transform ${showMore ? "rotate-90" : ""}`}
                  />
                  <span>Details</span>
                </button>

                {showMore && (
                  <div className="animate-exercise-expand">
                    <div className="space-y-3 pt-1">
                      {discipline !== "running" &&
                        discipline !== "swimming" &&
                        discipline !== "bike" && (
                          isLiveMode && !editingDuration && duration === "" ? (
                            <button
                              type="button"
                              onClick={() => setEditingDuration(true)}
                              className="w-full h-11 rounded-xl px-3 border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-left flex items-center justify-between active:scale-[0.99] transition-transform"
                            >
                              <span className="text-xs text-slate-500 dark:text-neutral-400">Dauer</span>
                              <span className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                                {formatElapsed(liveElapsedSec)}
                              </span>
                            </button>
                          ) : (
                            <Input
                              type="number"
                              min={1}
                              label="Dauer (Minuten)"
                              labelPlacement="outside"
                              autoFocus={editingDuration}
                              onBlur={() => {
                                if (!duration) setEditingDuration(false);
                              }}
                              endContent={
                                isLiveMode && duration ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDuration("");
                                      setEditingDuration(false);
                                    }}
                                    className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 shrink-0"
                                  >
                                    Timer
                                  </button>
                                ) : null
                              }
                              value={duration}
                              onValueChange={setDuration}
                              variant="bordered"
                              size="sm"
                              classNames={MODAL_INPUT_CLASSNAMES}
                            />
                          )
                        )}
                      <Textarea
                        label="Notiz (optional)"
                        labelPlacement="outside"
                        placeholder="Notiz hinzufügen…"
                        value={notes}
                        onValueChange={setNotes}
                        variant="bordered"
                        minRows={2}
                        maxRows={3}
                        size="sm"
                        classNames={MODAL_INPUT_CLASSNAMES}
                      />
                    </div>
                  </div>
                )}

                {!isEditMode && (
                  <button
                    type="button"
                    onClick={() => setShowBodyWeight((v) => !v)}
                    className={`flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-neutral-400 ${accentUi.hoverText}`}
                  >
                    <ChevronRight
                      size={14}
                      className={`transition-transform ${showBodyWeight ? "rotate-90" : ""}`}
                    />
                    <span>Gewicht{bwInput ? ` (${bwInput} kg)` : ""}</span>
                  </button>
                )}

                {showBodyWeight && !isEditMode && (
                  <div className="animate-exercise-expand">
                    <div className="space-y-2 pt-0.5">
                      <div className={`h-10 flex items-center rounded-xl border bg-white dark:bg-neutral-900 p-1 gap-1 ${accentUi.activeCell}`}>
                        {[-0.5, -0.1].map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setBwDirty(true);
                              setBwInput((v) =>
                                String(
                                  Math.max(
                                    20,
                                    Number((Number(v || 75) + delta).toFixed(1))
                                  )
                                )
                              );
                            }}
                            className="h-8 px-2.5 shrink-0 rounded-lg bg-slate-100 dark:bg-neutral-800 text-xs font-bold text-slate-600 dark:text-neutral-300 active:scale-90 transition-all"
                          >
                            {delta}
                          </button>
                        ))}

                        {editingBw ? (
                          <input
                            type="number"
                            step="0.1"
                            inputMode="decimal"
                            aria-label="Körpergewicht in kg"
                            placeholder="75.0"
                            autoFocus
                            value={bwInput}
                            onBlur={() => setEditingBw(false)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                setEditingBw(false);
                              }
                            }}
                            onChange={(e) => {
                              setBwDirty(true);
                              setBwInput(e.target.value);
                            }}
                            className="flex-1 min-w-[48px] h-8 text-center bg-transparent text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingBw(true)}
                            aria-label="Körpergewicht direkt eingeben"
                            className="flex-1 min-w-[48px] h-8 flex items-center justify-center gap-1 rounded-md hover:bg-slate-50 dark:hover:bg-neutral-800/60"
                          >
                            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                              {bwInput || "75.0"}
                            </span>
                            <span className="text-[10px] font-medium text-slate-400">
                              kg
                            </span>
                          </button>
                        )}

                        {[0.1, 0.5].map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setBwDirty(true);
                              setBwInput((v) =>
                                String(Number((Number(v || 75) + delta).toFixed(1)))
                              );
                            }}
                            className={`h-8 px-2.5 shrink-0 rounded-lg text-xs font-bold active:scale-90 transition-all ${accentUi.plusBtn}`}
                          >
                            +{delta}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </ModalBody>

              <ModalFooter className="flex items-center justify-end gap-2 px-4 pb-5">
                {isLiveMode && liveStarted ? (
                  <Button
                    variant="light"
                    onPress={() => {
                      showConfirmToast({
                        id: "discard-session-confirm",
                        title: "Laufende Session verwerfen?",
                        description: "Alle bisher erfassten Daten dieser Session gehen verloren.",
                        confirmLabel: "Verwerfen",
                        tone: "danger",
                        onConfirm: () => {
                          discardActiveSession();
                          const doneId = toast("Session verworfen", {
                            id: "session-discarded",
                            duration: 2000,
                          });
                          setTimeout(() => toast.remove(doneId), 2200);
                          closeModal();
                        },
                      });
                    }}
                    className="text-slate-500 hover:text-rose-500"
                  >
                    Verwerfen
                  </Button>
                ) : (
                  <Button variant="light" onPress={closeModal}>
                    Abbrechen
                  </Button>
                )}
                {isLiveMode && !liveStarted ? (
                  <Button
                    className={`bg-gradient-to-r ${meta.btnGradient} text-white font-semibold shadow-md`}
                    onPress={() => {
                      setLiveStarted(true);
                      setLiveElapsedSec(0);
                      startOrUpdateActiveSession({
                        id: `live_${Date.now()}`,
                        startedAt: Date.now(),
                        date: targetISO,
                        discipline,
                        focus,
                        customTitle: customTitle.trim(),
                        exercises,
                        intensity,
                        duration,
                        distance: distance ? Number(distance) : null,
                        notes,
                      });
                    }}
                  >
                    Training starten
                  </Button>
                ) : (
                  <Button
                    className={`bg-gradient-to-r ${meta.btnGradient} text-white font-semibold shadow-md`}
                    isLoading={saving}
                    onPress={handleSave}
                  >
                    {isLiveMode ? "Training abschließen" : isEditMode ? "Aktualisieren" : "Speichern"}
                  </Button>
                )}
              </ModalFooter>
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
