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
    if (mode === "single") return `${t} km am Stück (${periodLabel})`;
    return mode === "daily"
      ? `Jeden Tag ${t} km Laufen`
      : `${t} km Laufen (${periodLabel})`;
  }
  const ex = exerciseName || "Liegestütze";
  if (mode === "single") return `${t} ${ex} am Stück (${periodLabel})`;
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

  const todayISO = toISO(new Date());
  const heroChallenges = useMemo(
    () =>
      challengeProgressList.filter(
        (ch) => !ch.startISO || ch.startISO <= todayISO
      ),
    [challengeProgressList, todayISO]
  );
  const openHeroChallenges = useMemo(
    () => heroChallenges.filter((ch) => !(ch.achieved || ch.todayDone)),
    [heroChallenges]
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
  const heroSettleRef = useRef(null);

  const syncHeroHeight = (idx = heroIdx) => {
    const el = heroSlideRefs.current[idx];
    if (el && el.offsetHeight > 0) setHeroHeight(el.offsetHeight);
  };

  useEffect(() => {
    syncHeroHeight(heroIdx);
    const el = heroSlideRefs.current[heroIdx];
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncHeroHeight(heroIdx));
    ro.observe(el);
    return () => ro.disconnect();
  }, [heroIdx, heroChallenges.length, gymConfig]);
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
                if (heroSettleRef.current) clearTimeout(heroSettleRef.current);
                heroSettleRef.current = setTimeout(() => {
                  syncHeroHeight(idx);
                }, 180);
              }}
              style={{ WebkitOverflowScrolling: "touch" }}
              className="flex items-start overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3"
            >
              <div
                ref={(el) => (heroSlideRefs.current[0] = el)}
                className="snap-center snap-always shrink-0 w-full"
              >
                <GymSplitCard
                  onLogSplitDay={(splitDay) => {
                    setQuickLogPreset({ discipline: "gym", focus: splitDay });
                    setShowQuickLog(true);
                  }}
                />
              </div>

              {heroChallenges.length > 0 && (() => {
                const achievedCount = heroChallenges.filter(
                  (c) => c.achieved || c.todayDone
                ).length;
                const allDone = achievedCount === heroChallenges.length;
                const avgPct = Math.round(
                  heroChallenges.reduce((acc, c) => acc + (c.pct || 0), 0) /
                    heroChallenges.length
                );

                return (
                  <div
                    ref={(el) => (heroSlideRefs.current[1] = el)}
                    className="snap-center snap-always shrink-0 w-full"
                  >
                    <Card
                      className={`backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all duration-500 ${
                        allDone
                          ? "border border-emerald-500/35"
                          : "border border-white/60 dark:border-white/10"
                      }`}
                    >
                      <CardBody className="p-4 space-y-3.5">
                        {/* Header (wie GymSplitCard, in Freies-Training-Rose) */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`p-2 rounded-xl shrink-0 ${
                                allDone
                                  ? "bg-emerald-500/15 text-emerald-500"
                                  : "bg-rose-500/15 text-rose-500"
                              }`}
                            >
                              <Target size={17} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                Challenges
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                                {allDone ? (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                    {achievedCount} / {heroChallenges.length} · Geschafft
                                  </span>
                                ) : (
                                  `${achievedCount} / ${heroChallenges.length} geschafft`
                                )}
                              </div>
                            </div>
                          </div>

                          <Button
                            size="sm"
                            variant="light"
                            radius="full"
                            isIconOnly
                            aria-label="Neue Challenge anlegen"
                            onPress={() => {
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
                              setChallengeDraft({
                                ...base,
                                title: buildChallengeTitle(base),
                              });
                              setShowChallengeDetails(false);
                              setShowChallengeModal(true);
                            }}
                            className="text-slate-500 dark:text-neutral-400 shrink-0"
                          >
                            <Plus size={16} />
                          </Button>
                        </div>

                        {/* Gesamt-Fortschrittsbalken */}
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-neutral-800 overflow-hidden">
                          <div
                            style={{ width: `${avgPct}%` }}
                            className={`h-full rounded-full transition-all duration-700 ${
                              allDone
                                ? "bg-gradient-to-r from-emerald-400 to-teal-500 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                                : "bg-gradient-to-r from-rose-500 via-pink-500 to-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.35)]"
                            }`}
                          />
                        </div>

                        {/* Gestartete, noch offene Challenges untereinander; wenn alle geschafft -> kompakte Abschlussleiste wie beim Split */}
                        {allDone ? (
                          <div className="rounded-xl py-2 px-3 bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Check size={15} className="text-emerald-500 shrink-0" />
                              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                                Alle Challenges geschafft
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {openHeroChallenges.map((ch) => {
                              const ringRatio = Math.max(0, Math.min(1, (ch.pct || 0) / 100));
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
                              return (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={startQuick}
                                  className="w-full rounded-2xl py-2.5 px-3.5 border flex items-center justify-between gap-3 active:scale-[0.98] transition-all bg-rose-500/8 dark:bg-rose-500/10 border-rose-500/20 hover:bg-rose-500/12 dark:hover:bg-rose-500/15"
                                >
                                  <div className="text-left min-w-0 flex-1">
                                    <div className="text-[10px] uppercase tracking-wider font-semibold truncate text-rose-600/85 dark:text-rose-300/85">
                                      {ch.title}
                                    </div>
                                    <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate mt-0.5 tabular-nums">
                                      {ch.statusText}
                                    </div>
                                  </div>
                                  <div
                                    className="w-10 h-10 rounded-full p-[3px] shrink-0 transition-all duration-500 shadow-sm"
                                    style={{
                                      background: `conic-gradient(#f43f5e ${Math.round(ringRatio * 360)}deg, rgba(244, 63, 94, 0.16) 0deg)`,
                                    }}
                                  >
                                    <span className="w-full h-full rounded-full bg-white dark:bg-neutral-900 flex items-center justify-center text-rose-500">
                                      <Plus size={16} strokeWidth={2.5} />
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* 7-Tage-Wochenleiste (Mo–So): an welchen Tagen Challenges gemacht wurden */}
                        <div className="grid grid-cols-7 gap-1 pt-1 border-t border-slate-100 dark:border-neutral-800/80">
                          {weekIsoList(activeDate).map((iso, dIdx) => {
                            const dayLabels = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
                            const activeCount = heroChallenges.filter(
                              (c) => Number(c.byDay?.[iso] || 0) > 0
                            ).length;
                            return (
                              <div
                                key={iso}
                                className="flex flex-col items-center gap-1 pt-1.5"
                              >
                                <span className="text-[10px] font-medium text-slate-400 dark:text-neutral-500">
                                  {dayLabels[dIdx]}
                                </span>
                                {activeCount > 0 ? (
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                                      allDone
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                        : "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                                    }`}
                                  >
                                    {activeCount}×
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
              })()}
            </div>
          </div>

          {/* Zentrierte Pagination Dots */}
          {heroChallenges.length > 0 && (
            <div className="w-full flex items-center justify-center gap-1.5 pt-0.5">
              {[0, 1].map((i) => (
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
                        : "w-4 bg-rose-500"
                      : "w-1.5 bg-slate-300 dark:bg-neutral-700"
                  }`}
                />
              ))}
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
              className="py-1.5 px-2.5 -mr-2 rounded-xl text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-rose-500 active:scale-95 transition-all cursor-pointer touch-manipulation"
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
                        <div className="p-2.5 rounded-xl border shrink-0 bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30">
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
                            className="transition-all duration-500 ease-out stroke-rose-500"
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
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-hidden">
          {(() => {
            const isRun = challengeDraft.unit === "km";
            const chTheme = isRun
              ? {
                  badge: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
                  chipActive: "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300 shadow-sm",
                  previewBox: "border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent",
                  previewPill: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25",
                  focusNative: "focus:border-emerald-400/80 dark:focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/15",
                  focusInput: "group-data-[focus=true]:border-emerald-400/80 dark:group-data-[focus=true]:border-emerald-500/60 group-data-[focus=true]:ring-2 group-data-[focus=true]:ring-emerald-500/15",
                  btn: "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-500/25",
                }
              : {
                  badge: "bg-rose-500/15 text-rose-500 border-rose-500/30",
                  chipActive: "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300 shadow-sm",
                  previewBox: "border-rose-500/20 bg-gradient-to-br from-rose-500/10 via-rose-500/5 to-transparent",
                  previewPill: "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/25",
                  focusNative: "focus:border-rose-400/80 dark:focus:border-rose-500/60 focus:ring-2 focus:ring-rose-500/15",
                  focusInput: "group-data-[focus=true]:border-rose-400/80 dark:group-data-[focus=true]:border-rose-500/60 group-data-[focus=true]:ring-2 group-data-[focus=true]:ring-rose-500/15",
                  btn: "bg-gradient-to-r from-rose-500 to-pink-600 shadow-rose-500/25",
                };
            return (
              <>
          <SheetHandle onClose={() => setShowChallengeModal(false)} />
          <ModalHeader className="flex items-center gap-3 px-4 pt-2 pb-3 border-b border-slate-100 dark:border-neutral-800/80 shrink-0">
            <div className={`p-2 rounded-xl border ${chTheme.badge}`}>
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

          <ModalBody className="space-y-4 px-4 pt-3 pb-3 overflow-y-auto overscroll-contain flex-1 min-h-0">
            {/* 1. Kategorie-Chips (Übung = Rose, Laufen = Emerald) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                {
                  key: "free",
                  label: "Übung (Wdh)",
                  unit: "reps",
                  disc: "free",
                  icon: "Zap",
                  activeCls: "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300 shadow-sm",
                },
                {
                  key: "running",
                  label: "Laufen (km)",
                  unit: "km",
                  disc: "running",
                  icon: "Footprints",
                  activeCls: "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300 shadow-sm",
                },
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
                        ? cat.activeCls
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
            <div className={`flex items-center justify-between gap-3 py-3 px-3.5 rounded-2xl border ${chTheme.previewBox}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className={`p-2 rounded-xl border shrink-0 ${chTheme.badge}`}>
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
                      : challengeDraft.mode === "single"
                      ? `Am Stück: ${challengeDraft.target || 0} ${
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
              <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${chTheme.previewPill}`}>
                Vorschau
              </span>
            </div>

            {/* 3. Schnellauswahl: Übungen oder Lauf-Vorlagen */}
            {challengeDraft.unit !== "km" ? (() => {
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
                  className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-4"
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
                            ? chTheme.chipActive
                            : "bg-slate-50/80 dark:bg-neutral-800/70 border-slate-200/80 dark:border-neutral-700/70 text-slate-600 dark:text-neutral-300 font-medium"
                        }`}
                      >
                        {exName}
                      </button>
                    );
                  })}
                </div>
              );
            })() : (
              <div
                style={{
                  maskImage:
                    "linear-gradient(to right, black calc(100% - 16px), transparent)",
                  WebkitMaskImage:
                    "linear-gradient(to right, black calc(100% - 16px), transparent)",
                }}
                className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-4"
              >
                {[
                  { label: "5 km am Stück", mode: "single", period: "month", target: "5" },
                  { label: "10 km am Stück", mode: "single", period: "month", target: "10" },
                  { label: "15 km am Stück", mode: "single", period: "month", target: "15" },
                  { label: "21,1 km Halbmarathon", mode: "single", period: "month", target: "21.1" },
                  { label: "50 km / Monat", mode: "total", period: "month", target: "50" },
                  { label: "100 km / Monat", mode: "total", period: "month", target: "100" },
                ].map((preset) => {
                  const active =
                    challengeDraft.mode === preset.mode &&
                    String(challengeDraft.target) === preset.target;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setChallengeDraft((d) => {
                          const range = getDefaultChallengeRange(preset.mode, preset.period);
                          const next = {
                            ...d,
                            mode: preset.mode,
                            period: preset.period,
                            target: preset.target,
                            ...range,
                          };
                          return { ...next, title: buildChallengeTitle(next) };
                        })
                      }
                      className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-xl text-xs border transition-all active:scale-95 ${
                        active
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300 font-semibold"
                          : "bg-slate-50/80 dark:bg-neutral-800/70 border-slate-200/80 dark:border-neutral-700/70 text-slate-600 dark:text-neutral-300 font-medium"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 4. Modus & Zielwert in einer Zeile */}
            <div className="grid grid-cols-2 gap-2.5 items-end">
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                  Modus
                </span>
                <div className="relative">
                  <select
                    aria-label="Modus"
                    value={challengeDraft.mode || "total"}
                    onChange={(e) => {
                      const mode = e.target.value;
                      setChallengeDraft((d) => {
                        const period = d.period || "month";
                        const nextTarget =
                          mode === "daily"
                            ? d.unit === "km"
                              ? "5"
                              : "10"
                            : mode === "single"
                            ? d.unit === "km"
                              ? "10"
                              : "50"
                            : d.unit === "km"
                            ? period === "week"
                              ? "20"
                              : "50"
                            : period === "week"
                            ? "250"
                            : "1000";
                        const next = {
                          ...d,
                          mode,
                          target: nextTarget,
                        };
                        return { ...next, title: buildChallengeTitle(next) };
                      });
                    }}
                    className={`w-full h-10 pl-3 pr-8 appearance-none rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none ${chTheme.focusNative} transition-all`}
                  >
                    <option value="total">Insgesamt</option>
                    <option value="single">Am Stück (1 Einheit)</option>
                    <option value="daily">Jeden Tag</option>
                  </select>
                  <Icons.ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </label>

              <label className="block min-w-0">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5 px-0.5">
                  Ziel
                </span>
                <Input
                  size="sm"
                  type="number"
                  min={1}
                  variant="bordered"
                  aria-label="Ziel"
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
                      `h-10 min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none ${chTheme.focusInput} transition-all`,
                    input: "text-sm font-medium text-slate-900 dark:text-white",
                  }}
                />
              </label>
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
                <div className="animate-exercise-expand">
                  <div className="pt-2.5 space-y-3 min-w-0">
                    {/* Schnellwahl-Chips */}
                    <div className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(() => {
                      const now = new Date();
                      const todayISO = toISO(now);
                      const presets = [
                        {
                          label: "Dieser Monat",
                          period: "month",
                          range: getMonthRange(),
                        },
                        {
                          label: "Nächster Monat",
                          period: "month",
                          range: (() => {
                            const nm = new Date(now.getFullYear(), now.getMonth() + 1, 1);
                            return getMonthRange(
                              `${nm.getFullYear()}-${String(nm.getMonth() + 1).padStart(2, "0")}`
                            );
                          })(),
                        },
                        {
                          label: "Diese Woche",
                          period: "week",
                          range: getDefaultChallengeRange("total", "week"),
                        },
                        {
                          label: "Ab heute",
                          period: "month",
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
                                const next = { ...d, period: p.period, ...p.range };
                                return { ...next, title: buildChallengeTitle(next) };
                              })
                            }
                            className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all ${
                              active
                                ? chTheme.chipActive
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
                        className={`block appearance-none box-border w-full min-w-0 max-w-full h-10 px-3 rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none ${chTheme.focusNative} transition-all`}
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
                        className={`block appearance-none box-border w-full min-w-0 max-w-full h-10 px-3 rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none ${chTheme.focusNative} transition-all`}
                      />
                    </label>
                  </div>

                  {/* Name */}
                  <label className="block min-w-0">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5 px-0.5">
                      Name (optional)
                    </span>
                    <Input
                      size="sm"
                      variant="bordered"
                      aria-label="Name (optional)"
                      placeholder="z. B. 1.000 Liegestütze im Monat"
                      value={challengeDraft.title}
                      onValueChange={(v) =>
                        setChallengeDraft((d) => ({ ...d, title: v }))
                      }
                      classNames={{
                        inputWrapper:
                          `h-10 min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none ${chTheme.focusInput} transition-all`,
                        input: "text-sm font-medium text-slate-900 dark:text-white",
                      }}
                    />
                  </label>
                  </div>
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
              className={`${chTheme.btn} text-white font-semibold shadow-md`}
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
              </>
            );
          })()}
        </ModalContent>
      </Modal>
    </div>
  );
}
