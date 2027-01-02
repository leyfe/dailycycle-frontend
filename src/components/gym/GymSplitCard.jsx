// src/components/gym/GymSplitCard.jsx
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@nextui-org/react";
import { Dumbbell, SlidersHorizontal, CheckCircle2, Flame, Plus, Trophy } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { toISO } from "../index";
import { weekIsoList } from "@/utils/habitUtils";
import { GYM_SPLITS, GYM_SPLIT_LIST, BONUS_GYM_SUGGESTIONS, getNextSplitDay } from "@/utils/gymSplits";
import ButtonConfetti from "../habits/ButtonConfetti";
import SheetHandle from "../ui/SheetHandle";

const DAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

function shortTag(label) {
  if (!label) return "";
  const map = {
    "Brust & Rücken": "B&R",
    "Schultern & Arme": "S&A",
    Oberkörper: "OK",
    Unterkörper: "UK",
    Ganzkörper: "GK",
    Schultern: "Sch.",
    Rücken: "Rück.",
  };
  return map[label] || (label.length > 4 ? label.slice(0, 4) : label);
}

export default function GymSplitCard({ onLogSplitDay }) {
  const {
    gymConfig,
    setGymConfig,
    sessions,
    activeSession,
    activeDate,
    detailedStreaks,
    getSplitForDate,
    isSplitTestDue,
  } = useContext(AppContext);
  const [showConfig, setShowConfig] = useState(false);

  const activeForToday = getSplitForDate ? getSplitForDate() : gymConfig;
  const [draftSplit, setDraftSplit] = useState(activeForToday.split || "ppl");
  const [draftDays, setDraftDays] = useState(activeForToday.daysPerWeek || 4);

  const split = GYM_SPLITS[activeForToday.split] || GYM_SPLITS.ppl;
  const todayISO = toISO(new Date());
  const dueTestDays = split.days.filter((d) => isSplitTestDue?.(todayISO, d));
  const nextDay = useMemo(
    () => getNextSplitDay(activeForToday.split, sessions),
    [activeForToday.split, sessions]
  );

  const weekISOs = useMemo(() => weekIsoList(activeDate), [activeDate]);

  const weekGymSessions = useMemo(() => {
    const isoSet = new Set(weekISOs);
    return (sessions || []).filter((s) => s.discipline === "gym" && isoSet.has(s.date));
  }, [sessions, weekISOs]);

  const weekDayMap = useMemo(() => {
    return weekISOs.map((iso, idx) => {
      const daySessions = (sessions || []).filter((s) => s.date === iso);
      const gym = daySessions.find((s) => s.discipline === "gym");
      const other = daySessions.find((s) => s.discipline !== "gym");
      return {
        iso,
        label: DAY_LABELS[idx],
        gymFocus: gym?.focus || (gym ? "Gym" : null),
        otherLabel: other ? other.habit_name || other.discipline : null,
      };
    });
  }, [weekISOs, sessions]);

  const openConfig = () => {
    setDraftSplit(activeForToday.split || "ppl");
    setDraftDays(activeForToday.daysPerWeek || 4);
    setShowConfig(true);
  };

  const saveConfig = () => {
    setGymConfig({ split: draftSplit, daysPerWeek: Number(draftDays) });
    setShowConfig(false);
  };

  const targetDays = activeForToday.daysPerWeek || 4;
  const doneDays = weekGymSessions.length;
  const goalReached = doneDays >= targetDays;
  const progressPct = Math.min(100, Math.round((doneDays / targetDays) * 100));

  const orderedOpenDays = useMemo(() => {
    const counts = {};
    for (const d of split.days) counts[d] = 0;
    for (const s of weekGymSessions) {
      const f = String(s.focus || "").trim().toLowerCase();
      const match = split.days.find((d) => d.toLowerCase() === f);
      if (match) counts[match] += 1;
    }
    const minDone = Math.min(...split.days.map((d) => counts[d] || 0));
    let open = split.days.filter((d) => (counts[d] || 0) === minDone);

    // Wenn gerade eine Gym-Session mit einem Split-Tag läuft, diesen aus der Auswahl nehmen
    const runningFocus =
      activeSession?.discipline === "gym" && activeSession?.focus
        ? String(activeSession.focus).trim().toLowerCase()
        : "";
    if (runningFocus) {
      open = open.filter((d) => d.toLowerCase() !== runningFocus);
    }

    return open.includes(nextDay)
      ? [nextDay, ...open.filter((d) => d !== nextDay)]
      : open;
  }, [split.days, weekGymSessions, nextDay, activeSession]);

  const bonusSuggestions = BONUS_GYM_SUGGESTIONS.filter(
    (b) => !split.days.includes(b)
  );
  const primaryBonus = bonusSuggestions[0] || "Oberkörper";

  // Trigger confetti + vibration + shake when the split goal is completed
  const prevGoalReached = useRef(goalReached);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (!prevGoalReached.current && goalReached) {
      setCelebrate(true);
      if (navigator.vibrate) navigator.vibrate([40, 40, 80]);
      const t = setTimeout(() => setCelebrate(false), 1600);
      prevGoalReached.current = goalReached;
      return () => clearTimeout(t);
    }
    prevGoalReached.current = goalReached;
  }, [goalReached]);

  return (
    <>
      <Card
        className={`relative overflow-visible backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all duration-500 ${
          goalReached
            ? "border border-emerald-500/35"
            : "border border-white/60 dark:border-white/10"
        } ${celebrate ? "animate-shake" : ""}`}
      >
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
          <ButtonConfetti trigger={celebrate} size="lg" />
        </div>
        <CardBody className="p-4 space-y-3.5">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`p-2 rounded-xl shrink-0 transition-colors ${
                  goalReached
                    ? "bg-emerald-500/15 text-emerald-500"
                    : "bg-indigo-500/15 text-indigo-500 dark:text-indigo-400"
                }`}
              >
                {goalReached ? <CheckCircle2 size={17} /> : <Dumbbell size={17} />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {split.label}
                  </span>
                  {detailedStreaks?.gymGoalWeeks > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[10px] font-bold shrink-0">
                      <Flame size={10} /> {detailedStreaks.gymGoalWeeks}w
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                  {goalReached ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {doneDays} / {targetDays} Tage · Geschafft
                    </span>
                  ) : (
                    `${doneDays} / ${targetDays} Tage diese Woche`
                  )}
                </div>
              </div>
            </div>

            <Button
              size="sm"
              variant="light"
              radius="full"
              isIconOnly
              aria-label="Split konfigurieren"
              onPress={openConfig}
              className="text-slate-500 dark:text-neutral-400 shrink-0"
            >
              <SlidersHorizontal size={16} />
            </Button>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-neutral-800 overflow-hidden">
            <div
              style={{ width: `${progressPct}%` }}
              className={`h-full rounded-full transition-all duration-700 ${
                goalReached
                  ? "bg-gradient-to-r from-emerald-400 to-teal-500 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                  : "bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 shadow-[0_0_12px_rgba(99,102,241,0.45)]"
              }`}
            />
          </div>

          {/* Primary CTA: Goal reached -> compact completed bar, else horizontal cards for all split days */}
          {goalReached ? (
            <div className="rounded-xl py-2 px-3 bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                  Wochenziel abgeschlossen
                </span>
              </div>
              <button
                type="button"
                onClick={() => onLogSplitDay?.(primaryBonus)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 active:scale-95 transition-all"
              >
                <Plus size={12} />
                <span>{primaryBonus}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {orderedOpenDays.map((day, idx) => {
                const isNext = idx === 0;
                const splitStreak = detailedStreaks?.splitDays?.[day] || 0;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => onLogSplitDay?.(day)}
                    className={`w-full rounded-2xl py-2.5 px-3.5 border flex items-center justify-between gap-2 active:scale-[0.98] transition-all ${
                      isNext
                        ? "bg-indigo-500/10 dark:bg-indigo-500/15 border-indigo-500/25 hover:bg-indigo-500/15 dark:hover:bg-indigo-500/20"
                        : "bg-slate-100/75 dark:bg-neutral-800/60 border-slate-200/80 dark:border-neutral-700/70 hover:bg-slate-200/60 dark:hover:bg-neutral-800"
                    }`}
                  >
                    <div className="text-left min-w-0">
                      <div
                        className={`text-[10px] uppercase tracking-wider font-semibold ${
                          isNext
                            ? "text-indigo-600/80 dark:text-indigo-300/80"
                            : "text-slate-400 dark:text-neutral-500"
                        }`}
                      >
                        {isNext ? "Nächste Einheit" : "Alternativ"}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5 mt-0.5">
                        <span className="truncate">{day}</span>
                        {isSplitTestDue?.(todayISO, day) && (
                          <span
                            title="Testtag fällig"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-bold shrink-0"
                          >
                            <Trophy size={10} />
                            <span>Test</span>
                          </span>
                        )}
                        {splitStreak > 0 && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 ${
                              isNext
                                ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                            }`}
                          >
                            {splitStreak}w
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        isNext
                          ? "bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 text-white shadow-md shadow-indigo-500/30"
                          : "bg-white/90 dark:bg-neutral-700 text-slate-700 dark:text-neutral-200 border border-slate-200/80 dark:border-neutral-600 shadow-sm"
                      }`}
                    >
                      <Plus size={16} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {dueTestDays.length > 0 && goalReached && (
            <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
              <Trophy size={12} className="shrink-0" />
              <span className="truncate">
                Test fällig: {dueTestDays.join(" · ")}
              </span>
            </div>
          )}

          {/* Minimal 7-Day Week Dots (Mo–So) */}
          <div className="grid grid-cols-7 gap-1 pt-1 border-t border-slate-100 dark:border-neutral-800/80">
            {weekDayMap.map((d) => (
              <div key={d.iso} className="flex flex-col items-center gap-1 pt-1.5">
                <span className="text-[10px] font-medium text-slate-400 dark:text-neutral-500">
                  {d.label}
                </span>
                {d.gymFocus ? (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                    {shortTag(d.gymFocus)}
                  </span>
                ) : d.otherLabel ? (
                  <span className="w-2 h-2 rounded-full bg-cyan-400 my-1.5" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-neutral-800 my-1.5" />
                )}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Split & Training Days Modal */}
      <Modal
        isOpen={showConfig}
        onOpenChange={setShowConfig}
        placement="bottom-center"
        backdrop="blur"
        scrollBehavior="inside"
        className="max-w-full sm:max-w-md m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[85dvh]">
          {(onClose) => (
            <>
              <SheetHandle onClose={onClose} />
              <ModalHeader className="font-bold text-slate-900 dark:text-white pt-2">
                Gym Split & Trainingstage
              </ModalHeader>
              <ModalBody className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Split wählen
                  </label>
                  <div className="space-y-2">
                    {GYM_SPLIT_LIST.map((s) => {
                      const active = draftSplit === s.key;
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setDraftSplit(s.key)}
                          className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${
                            active
                              ? "bg-indigo-500/15 border-indigo-500/50 text-slate-900 dark:text-white"
                              : "bg-slate-50 dark:bg-neutral-800/60 border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-300"
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-sm">{s.label}</div>
                            <div className="text-xs opacity-75">
                              {s.days.join(" → ")}
                            </div>
                          </div>
                          {active && <CheckCircle2 size={18} className="text-indigo-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Gym-Tage pro Woche
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraftDays(n)}
                        className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${
                          draftDays === n
                            ? "bg-indigo-500 text-white border-indigo-500"
                            : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Abbrechen
                </Button>
                <Button
                  className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold"
                  onPress={saveConfig}
                >
                  Übernehmen
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </>
  );
}
