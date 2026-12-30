// src/pages/HomePage.jsx
import { useContext, useMemo, useState } from "react";
import { AppContext } from "../context/AppContext";
import BottomNav from "../components/layout/BottomNav.jsx";
import HabitGroup from "../components/habits/HabitGroup";
import HabitCard from "../components/habits/HabitCard";
import HabitModal from "../components/habits/HabitModal.jsx";
import HabitIntensityModal from "../components/habits/HabitIntensityModal.jsx";
import GymSplitCard from "../components/gym/GymSplitCard.jsx";
import Background from "../components/ui/Background.jsx";
import {
  Button,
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
import { Flame, Trash2, Pencil, Plus, Target, MoreVertical, Check } from "lucide-react";
import { toISO, weekIsoList } from "@/utils/habitUtils";
import { computeChallengeProgress } from "@/utils/challengeUtils";
import {
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
  formatExerciseSummary,
  inferDiscipline,
} from "@/utils/trainingConfig";
import { getNextSplitDay } from "@/utils/gymSplits";
import { showConfirmToast } from "@/utils/confirmToast";

const buildChallengeTitle = ({ unit, mode, period, target, exerciseName }) => {
  const t = target || (unit === "km" ? "50" : mode === "daily" ? "10" : "1000");
  if (unit === "km") {
    return mode === "daily"
      ? `Jeden Tag ${t} km Laufen`
      : `${t} km Laufen (${period === "week" ? "Woche" : "Monat"})`;
  }
  const ex = exerciseName || "Liegestütze";
  return mode === "daily"
    ? `Jeden Tag ${t} ${ex}`
    : `${t} ${ex} (${period === "week" ? "Woche" : "Monat"})`;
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
  const [challengeDraft, setChallengeDraft] = useState({
    title: "1000 Liegestütze (Monat)",
    mode: "total",
    target: "1000",
    unit: "reps",
    period: "month",
    exerciseName: "Liegestütze",
    discipline: "free",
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

        {/* Gym Split Tracker */}
        <GymSplitCard
          onLogSplitDay={(splitDay) => {
            setQuickLogPreset({ discipline: "gym", focus: splitDay });
            setShowQuickLog(true);
          }}
        />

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

                return (
                  <div
                    key={s.id}
                    className="rounded-2xl p-3.5 backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 flex items-center justify-between gap-3"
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
              className="text-xs text-slate-500 dark:text-neutral-400 hover:text-indigo-500"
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

        {/* Challenges (auf Startseite anlegen & starten wie Routinen) */}
        <section className="space-y-4 pt-1">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Challenges
            </h2>
            <button
              type="button"
              onClick={() => {
                setChallengeDraft({
                  id: null,
                  title: "1000 Liegestütze (Monat)",
                  mode: "total",
                  target: "1000",
                  unit: "reps",
                  period: "month",
                  exerciseName: "Liegestütze",
                  discipline: "free",
                });
                setShowChallengeModal(true);
              }}
              className="text-xs text-slate-500 dark:text-neutral-400 hover:text-amber-500"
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
                    key={ch.id}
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
                              setChallengeDraft({
                                id: ch.id,
                                title: ch.title,
                                mode: ch.mode || "total",
                                target: String(ch.target || 100),
                                unit: ch.unit || "reps",
                                period: ch.period || "month",
                                exerciseName: ch.exerciseName || "",
                                discipline: ch.discipline || "",
                              });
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

                    {/* Runder + Button mit Fortschrittsring-Kontur wie bei HabitCard */}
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

      {/* Challenge anlegen / bearbeiten Modal (ruhig & aufgeräumt wie HabitModal) */}
      <Modal
        isOpen={showChallengeModal}
        onClose={() => setShowChallengeModal(false)}
        placement="bottom-center"
        backdrop="blur"
        classNames={{
          base: "bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh]",
        }}
      >
        <ModalContent>
          <ModalHeader className="flex items-center gap-2.5 px-4 pt-4 pb-2">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
              <Target size={18} />
            </div>
            <span className="text-base font-bold text-slate-900 dark:text-white">
              {challengeDraft.id ? "Challenge bearbeiten" : "Neue Challenge"}
            </span>
          </ModalHeader>
          <ModalBody className="space-y-3.5 px-4 pt-1 pb-2">
            {/* 1. Kategorie */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-neutral-800">
              {[
                { key: "free", label: "Übung (Wdh)", unit: "reps", disc: "free" },
                { key: "running", label: "Laufen (km)", unit: "km", disc: "running" },
              ].map((cat) => {
                const active =
                  cat.key === "free"
                    ? challengeDraft.unit !== "km"
                    : challengeDraft.unit === "km";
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
                    className={`h-8 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? "bg-white dark:bg-neutral-900 text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-500 dark:text-neutral-400"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* 2. Übung (1-zeilig scrollbar wie im Trainings-Modal) */}
            {challengeDraft.unit !== "km" && (() => {
              const baseFree = [
                "Liegestütze",
                "Klimmzüge",
                "Sit-Ups",
                "Kniebeugen",
                "Burpees",
                "Plank",
              ];
              const customFree = exercisePrefs?.custom?.free || [];
              const fromSessions = (sessions || [])
                .filter((s) => s.discipline === "free")
                .flatMap((s) => (s.exercises || []).map((e) => e.name))
                .filter(Boolean);
              const suggestions = Array.from(
                new Set([...baseFree, ...customFree, ...fromSessions])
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

            {/* 3. Zielwert & Zeitraum in einer Zeile */}
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                size="sm"
                type="number"
                min={1}
                variant="bordered"
                label="Ziel"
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
                    "rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none",
                }}
              />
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
                    const next = { ...d, mode, period, target: nextTarget };
                    return { ...next, title: buildChallengeTitle(next) };
                  });
                }}
                className="h-12 px-3 rounded-xl text-xs font-semibold border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-700 dark:text-neutral-200 focus:outline-none"
              >
                <option value="month">Im Monat</option>
                <option value="week">In der Woche</option>
                <option value="daily">Jeden Tag</option>
              </select>
            </div>

            {/* 4. Name */}
            <Input
              size="sm"
              variant="bordered"
              label="Name"
              placeholder="z. B. 1.000 Liegestütze im Monat"
              value={challengeDraft.title}
              onValueChange={(v) => setChallengeDraft((d) => ({ ...d, title: v }))}
              classNames={{
                inputWrapper:
                  "rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none",
              }}
            />
          </ModalBody>
          <ModalFooter className="px-4 pb-5">
            <Button variant="light" onPress={() => setShowChallengeModal(false)}>
              Abbrechen
            </Button>
            <Button
              className="bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold"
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
