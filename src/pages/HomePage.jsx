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
import { Button } from "@nextui-org/react";
import * as Icons from "lucide-react";
import { Flame, Trash2, Pencil } from "lucide-react";
import { toISO, weekIsoList } from "@/utils/habitUtils";
import {
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
  formatExerciseSummary,
  inferDiscipline,
} from "@/utils/trainingConfig";
import { getNextSplitDay } from "@/utils/gymSplits";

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
  } = useContext(AppContext);

  const [showHabitModal, setShowHabitModal] = useState(false);
  const [editHabit, setEditHabit] = useState(null);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [quickLogPreset, setQuickLogPreset] = useState(null);
  const [editSession, setEditSession] = useState(null);

  const weekSummary = useMemo(() => {
    const weekISOs = new Set(weekIsoList(activeDate));
    const weekSessions = (sessions || []).filter((s) => weekISOs.has(s.date));
    const totalMinutes = weekSessions.reduce((acc, s) => acc + Number(s.duration || 0), 0);

    let completionCount = 0;
    for (const h of habits) {
      const by = completions?.[h.id] || {};
      for (const iso of weekISOs) {
        if ((by[iso] || 0) > 0) completionCount += Number(by[iso]);
      }
    }

    return {
      sessionCount: Math.max(weekSessions.length, completionCount),
      totalMinutes,
    };
  }, [activeDate, sessions, habits, completions]);

  // Only keep Endurance & Mobility routines (Gym is unified via Split, Free/Non-training are excluded)
  const routineHabits = useMemo(() => {
    const EXCLUDED = /^(lesen|learn|no sm|no a|upper body|brust|arme|leg|pushup|situp|pullup)/i;
    return (habits || []).filter((h) => {
      if (h.type === "bad") return false;
      if (EXCLUDED.test((h.name || "").trim())) return false;
      const disc = inferDiscipline(h);
      return disc === "running" || disc === "swimming" || disc === "stretching";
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
      const oldMap = {};
      for (const [iso, cnt] of Object.entries(completions?.[h.id] || {})) {
        if (iso < currentMondayISO) oldMap[iso] = cnt;
      }
      for (const s of sessions || []) {
        if (!weekSet.has(s.date)) continue;
        if (s.discipline === disc || String(s.habit_id) === String(h.id)) {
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
      <Background />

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
            <div className="rounded-2xl py-5 px-4 text-center bg-white/60 dark:bg-neutral-900/50 border border-slate-200/70 dark:border-neutral-800/80 text-xs text-slate-500 dark:text-neutral-400">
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
                    className="rounded-2xl p-3.5 bg-white/85 dark:bg-neutral-900/85 border border-slate-200/80 dark:border-neutral-800 flex items-center justify-between gap-3"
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
                        onPress={() => deleteSession(s.id)}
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
      </main>

      <BottomNav
        onQuickLog={() => {
          setQuickLogPreset(null);
          setShowQuickLog(true);
        }}
      />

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
        onClose={() => {
          setShowQuickLog(false);
          setQuickLogPreset(null);
          setEditSession(null);
        }}
      />
    </div>
  );
}
