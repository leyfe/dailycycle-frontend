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
import { Dumbbell, SlidersHorizontal, CheckCircle2, Flame, Plus } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { weekIsoList } from "@/utils/habitUtils";
import { GYM_SPLITS, GYM_SPLIT_LIST, BONUS_GYM_SUGGESTIONS, getNextSplitDay } from "@/utils/gymSplits";
import ButtonConfetti from "../habits/ButtonConfetti";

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
    activeDate,
    detailedStreaks,
    getSplitForDate,
  } = useContext(AppContext);
  const [showConfig, setShowConfig] = useState(false);

  const activeForToday = getSplitForDate ? getSplitForDate() : gymConfig;
  const [draftSplit, setDraftSplit] = useState(activeForToday.split || "ppl");
  const [draftDays, setDraftDays] = useState(activeForToday.daysPerWeek || 4);

  const split = GYM_SPLITS[activeForToday.split] || GYM_SPLITS.ppl;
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
  const otherDays = split.days.filter((d) => d !== nextDay);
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
            ? "border border-slate-300/80 dark:border-neutral-700/80"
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
                    ? "bg-slate-200/80 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300"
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
                    <span className="text-slate-600 dark:text-neutral-300 font-semibold">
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
                  ? "bg-gradient-to-r from-slate-400 to-slate-500 dark:from-neutral-500 dark:to-neutral-400"
                  : "bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 shadow-[0_0_12px_rgba(99,102,241,0.45)]"
              }`}
            />
          </div>

          {/* Primary CTA: Goal reached -> Neutral Gray + Bonus Suggestion, else Next Split Day */}
          {goalReached ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onLogSplitDay?.(primaryBonus)}
                className="relative overflow-hidden w-full rounded-2xl py-2.5 px-3.5 bg-gradient-to-r from-slate-600 via-slate-700 to-slate-800 dark:from-neutral-700 dark:via-neutral-800 dark:to-neutral-800 text-white shadow-md shadow-slate-500/15 dark:shadow-black/30 flex items-center justify-between active:scale-[0.98] transition-transform"
              >
                <div className="text-left min-w-0 relative z-10">
                  <div className="text-[10px] uppercase tracking-wider text-white/95 font-semibold flex items-center gap-1">
                    <CheckCircle2 size={11} /> Split abgeschlossen · Bonus:
                  </div>
                  <div className="text-sm font-bold leading-tight mt-0.5 truncate">
                    {primaryBonus}
                  </div>
                </div>
                <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0 relative z-10">
                  <Plus size={16} />
                </span>
              </button>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-1 px-1">
                <span className="text-[11px] font-medium text-slate-400 dark:text-neutral-500 shrink-0">
                  Mehr:
                </span>
                {bonusSuggestions.slice(1).concat(split.days).map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => onLogSplitDay?.(day)}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-neutral-800/80 text-slate-700 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800 shrink-0 active:scale-95 transition-all"
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onLogSplitDay?.(nextDay)}
                className="w-full rounded-2xl py-2.5 px-3.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25 flex items-center justify-between active:scale-[0.98] transition-transform"
              >
                <div className="text-left min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-white/75 font-semibold">
                    Nächste Einheit
                  </div>
                  <div className="text-sm font-bold leading-tight flex items-center gap-1.5 mt-0.5">
                    <span className="truncate">{nextDay}</span>
                    {(detailedStreaks?.splitDays?.[nextDay] || 0) > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 font-medium opacity-90 shrink-0">
                        {detailedStreaks.splitDays[nextDay]}w
                      </span>
                    )}
                  </div>
                </div>
                <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <Plus size={16} />
                </span>
              </button>

              {otherDays.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-[11px] text-slate-400 dark:text-neutral-500 shrink-0 mr-1">
                    Oder:
                  </span>
                  {otherDays.map((day) => {
                    const splitStreak = detailedStreaks?.splitDays?.[day] || 0;
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => onLogSplitDay?.(day)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-neutral-800/80 text-slate-700 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800 shrink-0 flex items-center gap-1.5 active:scale-95 transition-all"
                      >
                        <span>{day}</span>
                        {splitStreak > 0 && (
                          <span className="text-[10px] text-amber-500 font-bold">
                            {splitStreak}w
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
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
              <ModalHeader className="font-bold text-slate-900 dark:text-white">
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
