// src/pages/HomePage.jsx
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppContext } from "../context/AppContext";
import BottomNav from "../components/layout/BottomNav.jsx";
import HabitGroup from "../components/habits/HabitGroup";
import HabitCard from "../components/habits/HabitCard";
import HabitModal from "../components/habits/HabitModal.jsx";
import HabitIntensityModal from "../components/habits/HabitIntensityModal.jsx";
import GymSplitCard from "../components/gym/GymSplitCard.jsx";
import Background from "../components/ui/Background.jsx";
import SheetHandle from "../components/ui/SheetHandle.jsx";
import {
  Button,
  Card,
  CardBody,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Input,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@nextui-org/react";
import * as Icons from "lucide-react";
import { Flame, Trash2, Pencil, Plus, Target, MoreVertical, Check, Trophy } from "lucide-react";
import { addDays, toISO, weekIsoList } from "@/utils/habitUtils";
import { computeChallengeProgress } from "@/utils/challengeUtils";
import {
  FREE_EXERCISES,
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
  formatExerciseSummary,
  inferDiscipline,
} from "@/utils/trainingConfig";
import { getNextSplitDay } from "@/utils/gymSplits";
import { showConfirmToast } from "@/utils/confirmToast";

const MONTH_NAMES_DE = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const getMonthRange = (ym) => {
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth() + 1;
  if (typeof ym === "string" && /^\d{4}-\d{2}$/.test(ym)) {
    y = Number(ym.slice(0, 4));
    m = Number(ym.slice(5, 7));
  }
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0);
  return { startDate: toISO(start), endDate: toISO(end) };
};

const getDefaultChallengeRange = (mode, period) => {
  if (mode !== "daily" && period === "week") {
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7;
    const start = addDays(now, -dayOfWeek);
    const end = addDays(start, 6);
    return { startDate: toISO(start), endDate: toISO(end) };
  }
  return getMonthRange();
};

const buildChallengeTitle = ({ unit, mode, period, target, exerciseName, startDate }) => {
  const t = target || (unit === "km" ? "50" : mode === "daily" ? "10" : "1000");
  let periodLabel = period === "week" ? "Woche" : "Monat";
  if (mode !== "daily" && period !== "week" && startDate && /^\d{4}-\d{2}/.test(startDate)) {
    const mIdx = Number(startDate.slice(5, 7)) - 1;
    if (MONTH_NAMES_DE[mIdx]) periodLabel = MONTH_NAMES_DE[mIdx];
  }
  if (unit === "km") {
    return mode === "daily"
      ? `Jeden Tag ${t} km Laufen`
      : `${t} km Laufen (${periodLabel})`;
  }
  const ex = exerciseName || "Liegestütze";
  return mode === "daily"
    ? `Jeden Tag ${t} ${ex}`
    : `${t} ${ex} (${periodLabel})`;
};

const getDayLimit = (habit) => {
  switch (habit.frequency) {
    case "täglich":
    case "pro_tag":
      return habit.times_per_day && habit.times_per_day > 0 ? habit.times_per_day : 1;
    case "pro_woche":
      return habit.times_per_week && habit.times_per_week > 0 ? habit.times_per_week : 1;
    case "pro_monat":
      return habit.times_per_month && habit.times_per_month > 0 ? habit.times_per_month : 1;
    case "pro_jahr":
      return habit.times_per_year && habit.times_per_year > 0 ? habit.times_per_year : 1;
    default:
      return 1;
  }
};

export default function HomePage() {
  const {
    activeDate,
    groups,
    habits,
    completions,
    sessions,
    activeSession,
    trainingStreak,
    detailedStreaks,
    gymConfig,
    getSplitForDate,
    increment,
    deleteHabit,
    saveHabit,
    resetToday,
    deleteSession,
    challenges,
    saveChallenge,
    deleteChallenge,
    exercisePrefs,
    detectSessionPRs,
  } = useContext(AppContext);

  const challengeProgressList = useMemo(
    () => computeChallengeProgress(challenges, sessions),
    [challenges, sessions]
  );

  const [showHabitModal, setShowHabitModal] = useState(false);
  const [editHabit, setEditHabit] = useState(null);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [quickLogPreset, setQuickLogPreset] = useState(null);
  const [editSession, setEditSession] = useState(null);
  const [showChallengeModal, setShowChallengeModal] = useState(false);
  const [showChallengeDetails, setShowChallengeDetails] = useState(false);
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroHeight, setHeroHeight] = useState(null);
  const heroRef = useRef(null);
  const heroSlideRefs = useRef([]);

  useEffect(() => {
    const el = heroSlideRefs.current[heroIdx];
    if (!el) return;
    const measure = () => {
      if (el.offsetHeight > 0) setHeroHeight(el.offsetHeight);
    };
    // Kurze Verzögerung beim Wischen, damit iOS/Mobile-Snap nicht mitten in der Geste springt
    const t = setTimeout(measure, 90);
    if (typeof ResizeObserver === "undefined") {
      return () => clearTimeout(t);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [heroIdx, challengeProgressList.length, gymConfig]);
  const [challengeDraft, setChallengeDraft] = useState(() => {
    const range = getDefaultChallengeRange("total", "month");
    const base = {
      title: "",
      mode: "total",
      target: "1000",
      unit: "reps",
      period: "month",
      exerciseName: "Liegestütze",
      discipline: "free",
      ...range,
    };
    return { ...base, title: buildChallengeTitle(base) };
  });

  const weekSummary = useMemo(() => {
    const weekISOs = new Set(weekIsoList(activeDate));
    const weekSessions = (sessions || []).filter((s) => weekISOs.has(s.date));
    const totalMinutes = weekSessions.reduce((acc, s) => acc + Number(s.duration || 0), 0);

    return {
      sessionCount: weekSessions.length,
      totalMinutes,
    };
  }, [activeDate, sessions]);

  // Keep Endurance, Mobility & Free routines (Gym is unified via Split, legacy non-training excluded)
  const routineHabits = useMemo(() => {
    const EXCLUDED = /^(lesen|learn|no sm|no a|upper body|brust|arme|leg|pushup|situp|pullup)/i;
    return (habits || []).filter((h) => {
      if (h.type === "bad") return false;
      if (EXCLUDED.test((h.name || "").trim())) return false;
      const disc = inferDiscipline(h);
      return (
        disc === "running" ||
        disc === "swimming" ||
        disc === "stretching" ||
        disc === "free"
      );
    });
  }, [habits]);

  const grouped = useMemo(() => {
    const by = new Map();
    for (const h of routineHabits) {
      const gName = groups.find((x) => x.id === h.group_id)?.name || "Ausdauer & Mobility";
      if (!by.has(gName)) by.set(gName, []);
      by.get(gName).push(h);
    }
    return Array.from(by.entries()).sort(([aName], [bName]) => {
      const aGroup = groups.find((g) => g.name === aName);
      const bGroup = groups.find((g) => g.name === bName);
      return (aGroup?.sort_order ?? 999) - (bGroup?.sort_order ?? 999);
    });
  }, [routineHabits, groups]);

  const activeSplitCfg = getSplitForDate ? getSplitForDate() : gymConfig;
  const gymTargetDays = Number(activeSplitCfg?.daysPerWeek || 4);
  const currentWeekISOs = useMemo(() => weekIsoList(activeDate), [activeDate]);
  const currentMondayISO = currentWeekISOs[0];

  // Derive this week's routine completions directly from `sessions` so Home, Calendar & Stats always match 100%
  const routineCompletions = useMemo(() => {
    const weekSet = new Set(currentWeekISOs);
    const out = {};
    for (const h of routineHabits) {
      const disc = inferDiscipline(h);
      const linkedSet = new Set((h.linked_ids || []).map(String));
      const hNameLower = (h.name || "").trim().toLowerCase();
      const isGenericFree =
        disc === "free" &&
        (hNameLower === "frei" ||
          hNameLower === "freies training" ||
          hNameLower === "free");

      const oldMap = {};
      for (const [iso, cnt] of Object.entries(completions?.[h.id] || {})) {
        if (iso < currentMondayISO) oldMap[iso] = cnt;
      }
      for (const s of sessions || []) {
        if (!weekSet.has(s.date)) continue;
        const directOrLinked =
          String(s.habit_id) === String(h.id) ||
          (s.habit_id != null && linkedSet.has(String(s.habit_id)));

        let discMatch = false;
        if (disc === "free") {
          if (s.discipline === "free") {
            if (isGenericFree) {
              discMatch = true;
            } else {
              const sText = [
                s.habit_name || "",
                s.focus || "",
                ...(Array.isArray(s.exercises) ? s.exercises.map((e) => e.name || "") : []),
              ]
                .join(" ")
                .toLowerCase();
              const words = hNameLower
                .split(/[\s,·+\-/]+/)
                .filter((w) => w.length >= 3);
              discMatch = words.some((w) => sText.includes(w));
            }
          }
        } else {
          discMatch = s.discipline === disc;
        }

        if (directOrLinked || discMatch) {
          oldMap[s.date] = (oldMap[s.date] || 0) + 1;
        }
      }
      out[h.id] = oldMap;
    }
    return out;
  }, [routineHabits, completions, sessions, currentWeekISOs, currentMondayISO]);

  const gymWeekDone = useMemo(() => {
    const weekISOs = new Set(currentWeekISOs);
    return (sessions || []).filter(
      (s) => s.discipline === "gym" && weekISOs.has(s.date)
    ).length;
  }, [sessions, currentWeekISOs]);
  const nextGymDay = useMemo(
    () => getNextSplitDay(activeSplitCfg?.split, sessions),
    [activeSplitCfg?.split, sessions]
  );

  // Virtual Gym habit & completions so it renders with the exact same HabitCard look
  const virtualGymHabit = useMemo(
    () => ({
      id: "__gym_routine__",
      name: "Gym",
      discipline: "gym",
      icon: "Dumbbell",
      frequency: "pro_woche",
      times_per_week: gymTargetDays,
      type: "good",
      linked_ids: [],
    }),
    [gymTargetDays]
  );

  const gymRoutineCompletions = useMemo(() => {
    const map = {};
    for (const s of sessions || []) {
      if (s.discipline === "gym" && s.date) {
        map[s.date] = (map[s.date] || 0) + 1;
      }
    }
    return { __gym_routine__: map };
  }, [sessions]);

  const activeDateISO = useMemo(() => toISO(activeDate), [activeDate]);

  const daySessions = useMemo(() => {
    return (sessions || []).filter((s) => s.date === activeDateISO);
  }, [sessions, activeDateISO]);

  const isTodayActive = useMemo(
    () => toISO(activeDate) === toISO(new Date()),
    [activeDate]
  );

  const formattedDate = useMemo(() => {
    return new Intl.DateTimeFormat("de-DE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(activeDate);
  }, [activeDate]);

  return (
    <div
      className={`min-h-screen ${
        activeSession
          ? "pb-[calc(10.5rem+env(safe-area-inset-bottom))]"
          : "pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {/* Background is rendered persistently in App.jsx */}

      <main className="relative max-w-3xl mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] space-y-5">
        {/* Minimal Status Bar */}
        <section className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-1.5 min-w-0">
            {isTodayActive && (
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Heute
              </span>
            )}
            <span
              className={`truncate ${
                isTodayActive
                  ? "text-xs text-slate-500 dark:text-neutral-400 font-medium"
                  : "text-sm font-bold text-slate-900 dark:text-white"
              }`}
            >
              {formattedDate}
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium shrink-0">
            <span className="text-slate-900 dark:text-white font-semibold">
              {weekSummary.sessionCount}
            </span>{" "}
            {weekSummary.sessionCount === 1 ? "Einheit" : "Einheiten"} diese Woche
          </span>
        </section>

        {/* Wischbare Hero-Karten: Gym Split + aktive Challenges */}
        <section className="space-y-2">
          <div
            className="overflow-hidden"
            style={{
              height: heroHeight ? `${heroHeight}px` : undefined,
              transition: "height 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div
              ref={heroRef}
              onScroll={() => {
                const el = heroRef.current;
                if (!el || !el.clientWidth) return;
                const stride = el.clientWidth + 12; // w-full + gap-3 (12px)
                const idx = Math.round(el.scrollLeft / stride);
                if (idx !== heroIdx) setHeroIdx(idx);
              }}
              className="flex items-start overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3 scroll-smooth"
            >
              <div
                ref={(el) => (heroSlideRefs.current[0] = el)}
                className="snap-center shrink-0 w-full"
              >
                <GymSplitCard
                  onLogSplitDay={(splitDay) => {
                    setQuickLogPreset({ discipline: "gym", focus: splitDay });
                    setShowQuickLog(true);
                  }}
                />
              </div>

              {challengeProgressList.map((ch, idx) => {
              const isDone = ch.achieved || ch.todayDone;
              const startQuick = () => {
                setQuickLogPreset({
                  discipline:
                    ch.unit === "km"
                      ? "running"
                      : ch.exerciseName
                      ? "free"
                      : ch.discipline || "free",
                  focus:
                    ch.unit === "km"
                      ? undefined
                      : ch.exerciseName
                      ? "Challenge"
                      : undefined,
                  exercise: ch.exerciseName || null,
                });
                setShowQuickLog(true);
              };
              const rangeHint =
                ch.startISO && ch.endISO
                  ? `${ch.startISO.slice(8, 10)}.${ch.startISO.slice(5, 7)}. – ${ch.endISO.slice(8, 10)}.${ch.endISO.slice(5, 7)}.`
                  : "";

              return (
                <div
                  key={ch.id}
                  ref={(el) => (heroSlideRefs.current[idx + 1] = el)}
                  className="snap-center shrink-0 w-full"
                >
                  <Card
                    className={`backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all duration-500 ${
                      isDone
                        ? "border border-emerald-500/35"
                        : "border border-white/60 dark:border-white/10"
                    }`}
                  >
                    <CardBody className="p-4 space-y-3.5">
                      {/* Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`p-2 rounded-xl shrink-0 ${
                              isDone
                                ? "bg-emerald-500/15 text-emerald-500"
                                : "bg-amber-500/15 text-amber-500"
                            }`}
                          >
                            <Target size={17} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {ch.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                              {ch.mode === "daily"
                                ? `${ch.current} / ${ch.targetCount} Tage`
                                : `${ch.current} / ${ch.target} ${ch.uLabel}`}
                              {rangeHint ? ` · ${rangeHint}` : ""}
                            </div>
                          </div>
                        </div>

                        <Dropdown>
                          <DropdownTrigger>
                            <Button
                              size="sm"
                              variant="light"
                              radius="full"
                              isIconOnly
                              aria-label={`Challenge ${ch.title} Optionen`}
                              className="text-slate-500 dark:text-neutral-400 shrink-0"
                            >
                              <MoreVertical size={16} />
                            </Button>
                          </DropdownTrigger>
                          <DropdownMenu
                            aria-label="Challenge Aktionen"
                            onAction={(key) => {
                              if (key === "edit") {
                                const m = ch.mode || "total";
                                const p = ch.period || "month";
                                const fallbackRange = getDefaultChallengeRange(m, p);
                                setChallengeDraft({
                                  id: ch.id,
                                  title: ch.title,
                                  mode: m,
                                  target: String(ch.target || 100),
                                  unit: ch.unit || "reps",
                                  period: p,
                                  exerciseName: ch.exerciseName || "",
                                  discipline: ch.discipline || "",
                                  startDate: ch.startDate || fallbackRange.startDate,
                                  endDate: ch.endDate || fallbackRange.endDate,
                                });
                                setShowChallengeDetails(
                                  Boolean(ch.startDate || ch.endDate)
                                );
                                setShowChallengeModal(true);
                              }
                              if (key === "delete") {
                                showConfirmToast({
                                  id: `del-ch-${ch.id}`,
                                  title: "Challenge löschen?",
                                  description: ch.title,
                                  confirmLabel: "Löschen",
                                  tone: "danger",
                                  onConfirm: () => deleteChallenge(ch.id),
                                });
                              }
                            }}
                          >
                            <DropdownItem key="edit" startContent={<Pencil size={14} />}>
                              Bearbeiten
                            </DropdownItem>
                            <DropdownItem
                              key="delete"
                              color="danger"
                              className="text-danger"
                              startContent={<Trash2 size={14} />}
                            >
                              Löschen
                            </DropdownItem>
                          </DropdownMenu>
                        </Dropdown>
                      </div>

                      {/* Progress Bar (Amber/Orange-Gradient wie Split) */}
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-neutral-800 overflow-hidden">
                        <div
                          style={{ width: `${ch.pct}%` }}
                          className={`h-full rounded-full transition-all duration-700 ${
                            isDone
                              ? "bg-gradient-to-r from-emerald-400 to-teal-500 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                              : "bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400 shadow-[0_0_12px_rgba(245,158,11,0.45)]"
                          }`}
                        />
                      </div>

                      {/* Quick-Action CTA */}
                      <button
                        type="button"
                        onClick={startQuick}
                        className={`w-full rounded-2xl py-2.5 px-3.5 border flex items-center justify-between active:scale-[0.98] transition-all ${
                          isDone
                            ? "bg-emerald-500/10 border-emerald-500/25 hover:bg-emerald-500/15"
                            : "bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/25 hover:bg-amber-500/15 dark:hover:bg-amber-500/20"
                        }`}
                      >
                        <div className="text-left min-w-0">
                          <div
                            className={`text-[10px] uppercase tracking-wider font-semibold ${
                              isDone
                                ? "text-emerald-600 dark:text-emerald-300"
                                : "text-amber-600/90 dark:text-amber-300/90"
                            }`}
                          >
                            {isDone ? "Challenge erreicht" : "Aktive Challenge"}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate mt-0.5">
                            {ch.statusText}
                          </div>
                        </div>
                        <span
                          className={`w-9 h-9 rounded-full text-white shadow-md flex items-center justify-center shrink-0 ${
                            isDone
                              ? "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-500/30"
                              : "bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 shadow-amber-500/30"
                          }`}
                        >
                          {isDone ? (
                            <Check size={16} />
                          ) : (
                            <Plus size={16} />
                          )}
                        </span>
                      </button>

                      {/* 7-Tage-Wochenleiste (Mo–So): wann wurde die Challenge gemacht */}
                      <div className="grid grid-cols-7 gap-1 pt-1 border-t border-slate-100 dark:border-neutral-800/80">
                        {weekIsoList(activeDate).map((iso, dIdx) => {
                          const dayLabels = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
                          const val = Number((ch.byDay?.[iso] || 0).toFixed(1));
                          const dayHit =
                            ch.mode === "daily" ? val >= Number(ch.target || 1) : val > 0;
                          return (
                            <div
                              key={iso}
                              className="flex flex-col items-center gap-1 pt-1.5"
                            >
                              <span className="text-[10px] font-medium text-slate-400 dark:text-neutral-500">
                                {dayLabels[dIdx]}
                              </span>
                              {val > 0 ? (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                                    dayHit && (isDone || ch.mode === "daily")
                                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                      : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                                  }`}
                                >
                                  {val}
                                </span>
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-neutral-800 my-1.5" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </CardBody>
                  </Card>
                </div>
              );
            })}
            </div>
          </div>

          {/* Zentrierte Pagination Dots */}
          {challengeProgressList.length > 0 && (
            <div className="w-full flex items-center justify-center gap-1.5 pt-0.5">
              {Array.from({ length: 1 + challengeProgressList.length }).map(
                (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Karte ${i + 1}`}
                    onClick={() => {
                      const el = heroRef.current;
                      if (el) {
                        el.scrollTo({
                          left: i * (el.clientWidth + 12),
                          behavior: "smooth",
                        });
                      }
                      setHeroIdx(i);
                    }}
                    className={`h-1.5 rounded-full transition-all ${
                      heroIdx === i
                        ? i === 0
                          ? "w-4 bg-indigo-500"
                          : "w-4 bg-amber-500"
                        : "w-1.5 bg-slate-300 dark:bg-neutral-700"
                    }`}
                  />
                )
              )}
            </div>
          )}
        </section>

        {/* Today's Logged Sessions */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Einheiten · {activeDate.getDate()}.{activeDate.getMonth() + 1}.
            </h2>
            <button
              type="button"
              onClick={() => {
                setQuickLogPreset({ discipline: "free" });
                setShowQuickLog(true);
              }}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              + Freies Training
            </button>
          </div>

          {daySessions.length === 0 ? (
            <div className="py-5 px-4 text-center text-xs text-slate-400 dark:text-neutral-500">
              Noch nichts für diesen Tag eingetragen.
            </div>
          ) : (
            <div className="space-y-2">
              {daySessions.map((s) => {
                const meta = getDisciplineMeta(s.discipline);
                const DIcon = Icons[meta.icon] || Icons.Dumbbell;
                const pace =
                  s.discipline === "running"
                    ? formatPace(s.distance, s.duration)
                    : s.discipline === "swimming"
                    ? formatSwimPace(s.distance, s.duration)
                    : null;
                const earlierForSession = (sessions || []).filter(
                  (x) =>
                    String(x.id) !== String(s.id) &&
                    (x.date < s.date ||
                      (x.date === s.date && Number(x.id || 0) < Number(s.id || 0)))
                );
                const sessionPRs = detectSessionPRs
                  ? detectSessionPRs(s, earlierForSession)
                  : [];

                return (
                  <div
                    key={s.id}
                    className={`rounded-2xl p-3.5 backdrop-blur-xl border shadow-lg transition-all flex items-center justify-between gap-3 ${
                      sessionPRs.length > 0
                        ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-400/50 shadow-amber-500/10"
                        : "bg-white/65 dark:bg-neutral-900/55 border-white/60 dark:border-white/10 shadow-slate-900/5 dark:shadow-black/25"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`p-2 rounded-xl border shrink-0 ${meta.badgeClass}`}>
                        <DIcon size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            {s.habit_name || meta.label}
                          </span>
                          {s.focus && (
                            <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                              · {s.focus}
                            </span>
                          )}
                          {s.discipline === "running" && s.environment && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              {s.environment === "treadmill" ? "Laufband" : "Outdoor"}
                            </span>
                          )}
                          {sessionPRs.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-300">
                              <Trophy size={10} /> PR
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-neutral-400 flex items-center gap-2 flex-wrap mt-0.5">
                          {s.startedAt && s.endedAt && (
                            <span>
                              {new Date(s.startedAt).toLocaleTimeString("de-DE", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              –
                              {new Date(s.endedAt).toLocaleTimeString("de-DE", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              {" · "}
                            </span>
                          )}
                          {s.duration > 0 && <span>{s.duration} min</span>}
                          {s.distance > 0 && (
                            <span>
                              · {s.distance}
                              {s.discipline === "running" ? " km" : " m"}
                            </span>
                          )}
                          {pace && <span>({pace})</span>}
                          {s.intensity > 0 && <span>· RPE {s.intensity}/10</span>}
                        </div>
                        {Array.isArray(s.exercises) && s.exercises.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {s.exercises.map((ex, i) => (
                              <span
                                key={`${ex.name}-${i}`}
                                className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300"
                              >
                                {ex.name} {formatExerciseSummary(ex)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        isIconOnly
                        size="sm"
                        variant="light"
                        aria-label="Einheit bearbeiten"
                        onPress={() => {
                          setEditSession(s);
                          setShowQuickLog(true);
                        }}
                      >
                        <Pencil size={14} className="text-slate-400" />
                      </Button>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="light"
                        color="danger"
                        aria-label="Einheit löschen"
                        onPress={() =>
                          showConfirmToast({
                            id: `delete-session-${s.id}`,
                            title: `„${s.habit_name || meta.label}“ löschen?`,
                            description: "Diese Trainingseinheit wird dauerhaft entfernt.",
                            confirmLabel: "Löschen",
                            tone: "danger",
                            onConfirm: () => deleteSession(s.id),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Unified Gym Routine + Endurance/Mobility Routines */}
        <section className="space-y-4 pt-1">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Wochen-Routinen
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditHabit(null);
                setShowHabitModal(true);
              }}
              className="py-1.5 px-2.5 -mr-2 rounded-xl text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-indigo-500 active:scale-95 transition-all cursor-pointer touch-manipulation"
            >
              + Routine
            </button>
          </div>

          {/* Single Unified Gym Routine Card (exact HabitCard look, synced with Split daysPerWeek) */}
          <HabitCard
            habit={virtualGymHabit}
            activeDate={activeDate}
            increment={() => {}}
            completions={gymRoutineCompletions}
            groupColor="violet"
            hideMenu
            streakOverride={detailedStreaks?.gymGoalWeeks || 0}
            onQuickAction={() => {
              setQuickLogPreset({ discipline: "gym", focus: nextGymDay });
              setShowQuickLog(true);
            }}
          />

          {grouped.map(([groupName, list]) => (
            <HabitGroup
              key={groupName}
              groupName={groupName}
              list={list}
              activeDate={activeDate}
              increment={increment}
              onEditRequest={(hb) => {
                setEditHabit(hb);
                setShowHabitModal(true);
              }}
              onDeleteRequest={deleteHabit}
              onResetTodayRequest={resetToday}
              getDayLimit={getDayLimit}
              completions={routineCompletions}
            />
          ))}
        </section>

        {/* Challenges (unten inkl. + Challenge) */}
        <section className="space-y-4 pt-1">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Challenges
            </h2>
            <button
              type="button"
              onClick={() => {
                const range = getDefaultChallengeRange("total", "month");
                const base = {
                  id: null,
                  mode: "total",
                  target: "1000",
                  unit: "reps",
                  period: "month",
                  exerciseName: "Liegestütze",
                  discipline: "free",
                  ...range,
                };
                setChallengeDraft({ ...base, title: buildChallengeTitle(base) });
                setShowChallengeDetails(false);
                setShowChallengeModal(true);
              }}
              className="py-1.5 px-2.5 -mr-2 rounded-xl text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-amber-500 active:scale-95 transition-all cursor-pointer touch-manipulation"
            >
              + Challenge
            </button>
          </div>

          {challengeProgressList.length > 0 && (
            <div className="space-y-2">
              {challengeProgressList.map((ch) => {
                const isDone = ch.achieved || ch.todayDone;
                const ringRatio = Math.max(0, Math.min(1, ch.pct / 100));
                return (
                  <div
                    key={`bottom-${ch.id}`}
                    className={`relative group flex items-center justify-between py-3 px-4 border rounded-2xl transition-all duration-500 ${
                      isDone
                        ? "backdrop-blur-xl bg-white/50 dark:bg-neutral-900/45 border-emerald-500/30 shadow-sm"
                        : "backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25"
                    }`}
                  >
                    <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                      <div className="flex flex-1 items-center gap-3 pl-1 min-w-0">
                        <div className="p-2.5 rounded-xl border shrink-0 bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30">
                          <Target size={20} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-slate-800 dark:text-neutral-100 text-sm sm:text-base truncate">
                            {ch.title}
                          </h3>
                          <div className="text-xs text-slate-500 dark:text-neutral-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span className="tabular-nums">
                              {ch.mode === "daily"
                                ? `${ch.current}/${ch.targetCount} Tage`
                                : `${ch.current}/${ch.target} ${ch.uLabel}`}
                            </span>
                            {isDone && (
                              <>
                                <span>·</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  Geschafft!
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <Dropdown>
                        <DropdownTrigger>
                          <Button
                            isIconOnly
                            size="sm"
                            variant="light"
                            color="default"
                            aria-label={`Challenge ${ch.title} Optionen`}
                            className="mr-2 shrink-0"
                          >
                            <MoreVertical className="dark:text-neutral-600" size={16} />
                          </Button>
                        </DropdownTrigger>
                        <DropdownMenu
                          aria-label="Challenge Aktionen"
                          onAction={(key) => {
                            if (key === "edit") {
                              const m = ch.mode || "total";
                              const p = ch.period || "month";
                              const fallbackRange = getDefaultChallengeRange(m, p);
                              setChallengeDraft({
                                id: ch.id,
                                title: ch.title,
                                mode: m,
                                target: String(ch.target || 100),
                                unit: ch.unit || "reps",
                                period: p,
                                exerciseName: ch.exerciseName || "",
                                discipline: ch.discipline || "",
                                startDate: ch.startDate || fallbackRange.startDate,
                                endDate: ch.endDate || fallbackRange.endDate,
                              });
                              setShowChallengeDetails(Boolean(ch.startDate || ch.endDate));
                              setShowChallengeModal(true);
                            }
                            if (key === "delete") {
                              showConfirmToast({
                                id: `del-ch-${ch.id}`,
                                title: "Challenge löschen?",
                                description: ch.title,
                                confirmLabel: "Löschen",
                                tone: "danger",
                                onConfirm: () => deleteChallenge(ch.id),
                              });
                            }
                          }}
                        >
                          <DropdownItem key="edit">Bearbeiten</DropdownItem>
                          <DropdownItem key="delete" color="danger" className="text-danger">
                            Löschen
                          </DropdownItem>
                        </DropdownMenu>
                      </Dropdown>
                    </div>

                    <div className="relative flex items-center justify-center w-12 h-12 shrink-0">
                      {!isDone && (
                        <svg
                          className="absolute inset-0 -rotate-90 pointer-events-none"
                          width="48"
                          height="48"
                          viewBox="0 0 48 48"
                        >
                          <circle
                            cx="24"
                            cy="24"
                            r="20"
                            fill="none"
                            strokeWidth="4"
                            className="stroke-slate-200 dark:stroke-neutral-700"
                          />
                          <circle
                            cx="24"
                            cy="24"
                            r="20"
                            fill="none"
                            strokeWidth="4"
                            strokeDasharray={2 * Math.PI * 20}
                            strokeDashoffset={2 * Math.PI * 20 * (1 - ringRatio)}
                            strokeLinecap="round"
                            className="transition-all duration-500 ease-out stroke-amber-500"
                          />
                        </svg>
                      )}
                      <button
                        type="button"
                        aria-label={`Challenge ${ch.title} starten`}
                        onClick={() => {
                          setQuickLogPreset({
                            discipline:
                              ch.unit === "km"
                                ? "running"
                                : ch.exerciseName
                                ? "free"
                                : ch.discipline || "free",
                            focus:
                              ch.unit === "km"
                                ? undefined
                                : ch.exerciseName
                                ? "Challenge"
                                : undefined,
                            exercise: ch.exerciseName || null,
                          });
                          setShowQuickLog(true);
                        }}
                        className={`border-0 rounded-full relative z-10 flex items-center justify-center transition-all duration-300 active:scale-95 ${
                          isDone
                            ? "h-10 w-10 bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                            : "h-9 w-9 bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-700/80"
                        }`}
                      >
                        {isDone ? (
                          <Check size={20} strokeWidth={2.5} />
                        ) : (
                          <Plus size={18} strokeWidth={2.25} />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

      </main>

      {/* BottomNav is rendered persistently in App.jsx */}

      <HabitModal
        isOpen={showHabitModal}
        onOpenChange={(v) => {
          if (!v) setEditHabit(null);
          setShowHabitModal(v);
        }}
        onSave={saveHabit}
        initialHabit={editHabit}
        groups={[{ id: null, name: "Routinen" }, ...groups]}
      />

      <HabitIntensityModal
        isOpen={showQuickLog}
        habit={null}
        date={activeDate}
        editSession={editSession}
        presetDiscipline={quickLogPreset?.discipline}
        presetFocus={quickLogPreset?.focus}
        presetExercise={quickLogPreset?.exercise}
        onClose={() => {
          setShowQuickLog(false);
          setQuickLogPreset(null);
          setEditSession(null);
        }}
      />

      {/* Challenge anlegen / bearbeiten Modal (im gleichen Design wie HabitModal) */}
      <Modal
        isOpen={showChallengeModal}
        onOpenChange={(open) => setShowChallengeModal(open)}
        onClose={() => setShowChallengeModal(false)}
        placement="bottom-center"
        backdrop="blur"
        scrollBehavior="inside"
        className="max-w-full sm:max-w-lg m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh]">
          <SheetHandle onClose={() => setShowChallengeModal(false)} />
          <ModalHeader className="flex items-center gap-3 px-4 pt-2 pb-3 border-b border-slate-100 dark:border-neutral-800/80">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
              <Target size={18} />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {challengeDraft.id ? "Challenge bearbeiten" : "Neue Challenge"}
              </div>
              <div className="text-xs font-normal text-slate-500 dark:text-neutral-400">
                Ziel, Disziplin und Zeitraum festlegen
              </div>
            </div>
          </ModalHeader>

          <ModalBody className="space-y-4 px-4 pt-3 pb-3">
            {/* 1. Kategorie-Chips (1-zeilig wie im Routine-Modal) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { key: "free", label: "Übung (Wdh)", unit: "reps", disc: "free", icon: "Flame" },
                { key: "running", label: "Laufen (km)", unit: "km", disc: "running", icon: "Footprints" },
              ].map((cat) => {
                const active =
                  cat.key === "free"
                    ? challengeDraft.unit !== "km"
                    : challengeDraft.unit === "km";
                const CIcon = Icons[cat.icon] || Target;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() =>
                      setChallengeDraft((d) => {
                        const nextTarget =
                          cat.key === "running"
                            ? d.mode === "daily"
                              ? "5"
                              : d.period === "week"
                              ? "20"
                              : "50"
                            : d.mode === "daily"
                            ? "10"
                            : d.period === "week"
                            ? "250"
                            : "1000";
                        const nextEx =
                          cat.key === "free"
                            ? d.exerciseName || "Liegestütze"
                            : "";
                        const next = {
                          ...d,
                          unit: cat.unit,
                          discipline: cat.disc,
                          exerciseName: nextEx,
                          target: nextTarget,
                        };
                        return { ...next, title: buildChallengeTitle(next) };
                      })
                    }
                    className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
                      active
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300 shadow-sm"
                        : "bg-slate-50/80 dark:bg-neutral-800/70 border-slate-200/80 dark:border-neutral-700/70 text-slate-600 dark:text-neutral-300"
                    }`}
                  >
                    <CIcon size={14} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 2. Live-Vorschau */}
            <div className="flex items-center justify-between gap-3 py-3 px-3.5 rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl border bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30 shrink-0">
                  <Target size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100 truncate">
                    {challengeDraft.title || "Neue Challenge"}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums mt-0.5">
                    {challengeDraft.mode === "daily"
                      ? `Jeden Tag ${challengeDraft.target || 0} ${
                          challengeDraft.unit === "km" ? "km" : "Wdh"
                        }`
                      : `0 / ${challengeDraft.target || 0} ${
                          challengeDraft.unit === "km" ? "km" : "Wdh"
                        }`}
                    {challengeDraft.startDate && challengeDraft.endDate
                      ? ` · ${challengeDraft.startDate.slice(8, 10)}.${challengeDraft.startDate.slice(5, 7)}. – ${challengeDraft.endDate.slice(8, 10)}.${challengeDraft.endDate.slice(5, 7)}.`
                      : ""}
                  </div>
                </div>
              </div>
              <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                Vorschau
              </span>
            </div>

            {/* 3. Übungs-Schnellauswahl */}
            {challengeDraft.unit !== "km" && (() => {
              const customFree = exercisePrefs?.custom?.free || [];
              const fromSessions = (sessions || [])
                .filter((s) => s.discipline === "free")
                .flatMap((s) => (s.exercises || []).map((e) => e.name))
                .filter(Boolean);
              const suggestions = Array.from(
                new Set([...FREE_EXERCISES, ...customFree, ...fromSessions])
              );
              return (
                <div
                  style={{
                    maskImage:
                      "linear-gradient(to right, black calc(100% - 16px), transparent)",
                    WebkitMaskImage:
                      "linear-gradient(to right, black calc(100% - 16px), transparent)",
                  }}
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-4"
                >
                  {suggestions.map((exName) => {
                    const active =
                      challengeDraft.exerciseName?.toLowerCase() ===
                      exName.toLowerCase();
                    return (
                      <button
                        key={exName}
                        type="button"
                        onClick={() =>
                          setChallengeDraft((d) => {
                            const next = { ...d, exerciseName: exName };
                            return { ...next, title: buildChallengeTitle(next) };
                          })
                        }
                        className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-xl text-xs border transition-all active:scale-95 ${
                          active
                            ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300 font-semibold"
                            : "bg-slate-50/80 dark:bg-neutral-800/70 border-slate-200/80 dark:border-neutral-700/70 text-slate-600 dark:text-neutral-300 font-medium"
                        }`}
                      >
                        {exName}
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            {/* 4. Zeitraum-Art & Zielwert in einer Zeile */}
            <div className="grid grid-cols-2 gap-2.5 items-end">
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                  Zeitraum
                </span>
                <div className="relative">
                  <select
                    aria-label="Zeitraum"
                    value={
                      challengeDraft.mode === "daily"
                        ? "daily"
                        : challengeDraft.period === "week"
                        ? "week"
                        : "month"
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setChallengeDraft((d) => {
                        const mode = val === "daily" ? "daily" : "total";
                        const period = val === "week" ? "week" : "month";
                        const nextTarget =
                          mode === "daily"
                            ? d.unit === "km"
                              ? "5"
                              : "10"
                            : d.unit === "km"
                            ? period === "week"
                              ? "20"
                              : "50"
                            : period === "week"
                            ? "250"
                            : "1000";
                        const nextRange = getDefaultChallengeRange(mode, period);
                        const next = {
                          ...d,
                          mode,
                          period,
                          target: nextTarget,
                          ...nextRange,
                        };
                        return { ...next, title: buildChallengeTitle(next) };
                      });
                    }}
                    className="w-full h-10 pl-3 pr-8 appearance-none rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400/80 dark:focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15 transition-all"
                  >
                    <option value="month">Im Monat</option>
                    <option value="week">In der Woche</option>
                    <option value="daily">Jeden Tag</option>
                  </select>
                  <Icons.ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </label>

              <Input
                size="sm"
                type="number"
                min={1}
                variant="bordered"
                label="Ziel"
                labelPlacement="outside"
                endContent={
                  <span className="text-xs font-medium text-slate-400">
                    {challengeDraft.unit === "km" ? "km" : "Wdh"}
                  </span>
                }
                value={challengeDraft.target}
                onValueChange={(v) =>
                  setChallengeDraft((d) => {
                    const next = { ...d, target: v };
                    return { ...next, title: buildChallengeTitle(next) };
                  })
                }
                classNames={{
                  inputWrapper:
                    "h-10 min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none group-data-[focus=true]:border-amber-400/80 dark:group-data-[focus=true]:border-amber-500/60 group-data-[focus=true]:ring-2 group-data-[focus=true]:ring-amber-500/15 transition-all",
                  input: "text-sm font-medium text-slate-900 dark:text-white",
                  label: "text-[11px] font-semibold text-slate-500 dark:text-neutral-400 pb-1",
                }}
              />
            </div>

            {/* 5. Einklappbar: Zeitraum & Name (ohne Box-in-Box, wie im Routine-Modal) */}
            <div className="border-t border-slate-200/70 dark:border-neutral-800 pt-2">
              <button
                type="button"
                onClick={() => setShowChallengeDetails((v) => !v)}
                className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-neutral-200 transition-colors"
              >
                <span>Zeitraum & Name</span>
                <span className="flex items-center gap-1.5 text-[11px] font-normal text-slate-400">
                  {challengeDraft.startDate && challengeDraft.endDate
                    ? `${challengeDraft.startDate.slice(8, 10)}.${challengeDraft.startDate.slice(5, 7)}. – ${challengeDraft.endDate.slice(8, 10)}.${challengeDraft.endDate.slice(5, 7)}.`
                    : ""}
                  <Icons.ChevronDown
                    size={15}
                    className={`transition-transform duration-200 ${
                      showChallengeDetails ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              {showChallengeDetails && (
                <div className="pt-2.5 space-y-3 animate-exercise-expand">
                  {/* Schnellwahl-Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(() => {
                      const now = new Date();
                      const todayISO = toISO(now);
                      const isWeek =
                        challengeDraft.mode !== "daily" &&
                        challengeDraft.period === "week";
                      const presets = isWeek
                        ? [
                            {
                              label: "Diese Woche",
                              range: getDefaultChallengeRange("total", "week"),
                            },
                            {
                              label: "Nächste Woche",
                              range: (() => {
                                const day = (now.getDay() + 6) % 7;
                                const s = addDays(now, -day + 7);
                                return { startDate: toISO(s), endDate: toISO(addDays(s, 6)) };
                              })(),
                            },
                            {
                              label: "Ab heute (7 Tage)",
                              range: {
                                startDate: todayISO,
                                endDate: toISO(addDays(now, 6)),
                              },
                            },
                          ]
                        : [
                            {
                              label: "Dieser Monat",
                              range: getMonthRange(),
                            },
                            {
                              label: "Nächster Monat",
                              range: (() => {
                                const nm = new Date(now.getFullYear(), now.getMonth() + 1, 1);
                                return getMonthRange(
                                  `${nm.getFullYear()}-${String(nm.getMonth() + 1).padStart(2, "0")}`
                                );
                              })(),
                            },
                            {
                              label: "Ab heute",
                              range: {
                                startDate: todayISO,
                                endDate: getMonthRange().endDate,
                              },
                            },
                          ];

                      return presets.map((p) => {
                        const active =
                          challengeDraft.startDate === p.range.startDate &&
                          challengeDraft.endDate === p.range.endDate;
                        return (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() =>
                              setChallengeDraft((d) => {
                                const next = { ...d, ...p.range };
                                return { ...next, title: buildChallengeTitle(next) };
                              })
                            }
                            className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all ${
                              active
                                ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300"
                                : "bg-slate-50/80 dark:bg-neutral-800/70 border-slate-200/80 dark:border-neutral-700/70 text-slate-600 dark:text-neutral-300"
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      });
                    })()}
                  </div>

                  {/* Start- & Enddatum */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block min-w-0">
                      <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                        Startdatum
                      </span>
                      <input
                        type="date"
                        value={challengeDraft.startDate || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setChallengeDraft((d) => {
                            let nextEnd = d.endDate || val;
                            if (nextEnd && val && nextEnd < val) nextEnd = val;
                            const next = { ...d, startDate: val, endDate: nextEnd };
                            return { ...next, title: buildChallengeTitle(next) };
                          });
                        }}
                        className="block box-border w-full min-w-0 max-w-full h-10 px-3 rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400/80 dark:focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15 transition-all"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                        Enddatum
                      </span>
                      <input
                        type="date"
                        min={challengeDraft.startDate || undefined}
                        value={challengeDraft.endDate || ""}
                        onChange={(e) =>
                          setChallengeDraft((d) => ({ ...d, endDate: e.target.value }))
                        }
                        className="block box-border w-full min-w-0 max-w-full h-10 px-3 rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400/80 dark:focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15 transition-all"
                      />
                    </label>
                  </div>

                  {/* Name */}
                  <Input
                    size="sm"
                    variant="bordered"
                    label="Name (optional)"
                    labelPlacement="outside"
                    placeholder="z. B. 1.000 Liegestütze im Monat"
                    value={challengeDraft.title}
                    onValueChange={(v) =>
                      setChallengeDraft((d) => ({ ...d, title: v }))
                    }
                    classNames={{
                      inputWrapper:
                        "h-10 min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none group-data-[focus=true]:border-amber-400/80 dark:group-data-[focus=true]:border-amber-500/60 group-data-[focus=true]:ring-2 group-data-[focus=true]:ring-amber-500/15 transition-all",
                      input: "text-sm font-medium text-slate-900 dark:text-white",
                      label: "text-[11px] font-semibold text-slate-500 dark:text-neutral-400 pb-1",
                    }}
                  />
                </div>
              )}
            </div>
          </ModalBody>

          <ModalFooter className="px-4 pt-3 pb-5 border-t border-slate-100 dark:border-neutral-800/80">
            <Button variant="light" onPress={() => setShowChallengeModal(false)}>
              Abbrechen
            </Button>
            <Button
              isDisabled={
                !challengeDraft.title.trim() || Number(challengeDraft.target) <= 0
              }
              className="bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold shadow-md shadow-amber-500/25"
              onPress={() => {
                if (!challengeDraft.title.trim() || Number(challengeDraft.target) <= 0) {
                  return;
                }
                saveChallenge(challengeDraft);
                setShowChallengeModal(false);
              }}
            >
              Speichern
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
