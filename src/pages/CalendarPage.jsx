// src/pages/CalendarPage.jsx
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@nextui-org/react";
import * as Icons from "lucide-react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Pencil,
  Trophy,
  Dumbbell,
  CalendarRange,
  CheckCircle2,
  SlidersHorizontal,
  ChevronDown,
  Check,
} from "lucide-react";
import BottomNav from "../components/layout/BottomNav";
import Background from "../components/ui/Background";
import SheetHandle from "../components/ui/SheetHandle";
import HabitIntensityModal from "../components/habits/HabitIntensityModal";
import { AppContext } from "../context/AppContext";
import { toast } from "react-hot-toast";
import { toISO } from "../components";
import {
  DISCIPLINE_LIST,
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
  formatBikeSpeed,
  formatExerciseSummary,
} from "@/utils/trainingConfig";
import { GYM_SPLITS, GYM_SPLIT_LIST } from "@/utils/gymSplits";
import { showConfirmToast } from "@/utils/confirmToast";

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export default function CalendarPage() {
  const {
    sessions,
    activeSession,
    deleteSession,
    splitSchedule,
    addSplitChange,
    deleteSplitChange,
    getSplitForDate,
    testDays,
    deleteTestDay,
    isDateInTestWeek,
    togglePlannedTestWeek,
  } = useContext(AppContext);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [showLogModal, setShowLogModal] = useState(false);
  const [editSession, setEditSession] = useState(null);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [showDisciplineMenu, setShowDisciplineMenu] = useState(false);
  const disciplineDropdownRef = useRef(null);
  const [disciplineFilter, setDisciplineFilter] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("dailycycle.calendar.disciplines") || "[]"
      );
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "dailycycle.calendar.disciplines",
        JSON.stringify(disciplineFilter)
      );
    } catch {}
  }, [disciplineFilter]);

  useEffect(() => {
    if (!showDisciplineMenu) return;
    const onPointerDown = (e) => {
      if (
        disciplineDropdownRef.current &&
        !disciplineDropdownRef.current.contains(e.target)
      ) {
        setShowDisciplineMenu(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showDisciplineMenu]);

  const [planDate, setPlanDate] = useState(toISO(today));
  const [planSplit, setPlanSplit] = useState("ppl");
  const [planDays, setPlanDays] = useState(4);

  const selectedISO = useMemo(() => toISO(selectedDate), [selectedDate]);
  const todayISO = useMemo(() => toISO(today), [today]);

  const activeSplitForSelected = useMemo(
    () => getSplitForDate(selectedISO),
    [getSplitForDate, selectedISO, splitSchedule]
  );
  const activeSplitObj =
    GYM_SPLITS[activeSplitForSelected?.split] || GYM_SPLITS.ppl;

  const sessionsByDate = useMemo(() => {
    const map = new Map();
    for (const s of sessions || []) {
      if (!s?.date) continue;
      const disc = s.discipline || "gym";
      if (disciplineFilter.length > 0 && !disciplineFilter.includes(disc)) {
        continue;
      }
      if (!map.has(s.date)) map.set(s.date, []);
      map.get(s.date).push(s);
    }
    return map;
  }, [sessions, disciplineFilter]);

  const testsByDate = useMemo(() => {
    const map = new Map();
    for (const t of testDays || []) {
      if (!t?.date) continue;
      if (!map.has(t.date)) map.set(t.date, []);
      map.get(t.date).push(t);
    }
    return map;
  }, [testDays]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      d.setHours(0, 0, 0, 0);
      const iso = toISO(d);
      cells.push({
        day,
        date: d,
        iso,
        sessions: sessionsByDate.get(iso) || [],
        tests: testsByDate.get(iso) || [],
      });
    }
    return cells;
  }, [viewMonth, sessionsByDate, testsByDate]);

  const monthTitle = useMemo(() => {
    const str = new Intl.DateTimeFormat("de-DE", {
      month: "long",
      year: "numeric",
    }).format(viewMonth);
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, [viewMonth]);

  const selectedSessions = useMemo(
    () => sessionsByDate.get(selectedISO) || [],
    [sessionsByDate, selectedISO]
  );

  const selectedTests = useMemo(
    () => testsByDate.get(selectedISO) || [],
    [testsByDate, selectedISO]
  );

  const selectedDateLabel = useMemo(() => {
    return new Intl.DateTimeFormat("de-DE", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(selectedDate);
  }, [selectedDate]);

  const [monthSlideDir, setMonthSlideDir] = useState(null);
  const [calDragX, setCalDragX] = useState(0);
  const calTouchStartX = React.useRef(null);
  const calTouchStartY = React.useRef(null);
  const calDragLocked = React.useRef(null);

  const shiftMonth = (delta) => {
    setMonthSlideDir(delta > 0 ? "next" : "prev");
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const handleCalTouchStart = (e) => {
    calTouchStartX.current = e.touches[0].clientX;
    calTouchStartY.current = e.touches[0].clientY;
    calDragLocked.current = null;
  };

  const handleCalTouchMove = (e) => {
    if (calTouchStartX.current === null || calTouchStartY.current === null) return;
    const dx = e.touches[0].clientX - calTouchStartX.current;
    const dy = e.touches[0].clientY - calTouchStartY.current;
    if (calDragLocked.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      calDragLocked.current = Math.abs(dx) > Math.abs(dy);
    }
    if (calDragLocked.current !== true) return;
    setCalDragX(Math.max(-90, Math.min(90, dx * 0.55)));
  };

  const handleCalTouchEnd = (e) => {
    if (calTouchStartX.current === null || calTouchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - calTouchStartX.current;
    const wasHorizontal = calDragLocked.current === true;
    calTouchStartX.current = null;
    calTouchStartY.current = null;
    calDragLocked.current = null;
    setCalDragX(0);
    if (wasHorizontal && Math.abs(dx) > 45) {
      shiftMonth(dx < 0 ? 1 : -1);
    }
  };

  const openSplitPlanner = () => {
    setPlanDate(selectedISO);
    setPlanSplit(activeSplitForSelected?.split || "ppl");
    setPlanDays(activeSplitForSelected?.daysPerWeek || 4);
    setShowSplitModal(true);
  };

  const isSelectedPlannedTest = isDateInTestWeek(selectedISO);

  return (
    <div
      className={`min-h-screen ${
        activeSession
          ? "pb-[calc(10.5rem+env(safe-area-inset-bottom))]"
          : "pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {/* Background is rendered persistently in App.jsx */}

      <main className="max-w-3xl mx-auto px-4 pt-[max(0.75rem,env(safe-area-inset-top))] space-y-4">
        <header
          ref={disciplineDropdownRef}
          className="sticky top-[max(0.5rem,env(safe-area-inset-top))] z-30 rounded-2xl px-3.5 py-2.5 backdrop-blur-2xl bg-white/60 dark:bg-neutral-900/55 border border-white/50 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/30"
        >
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              Kalender
            </h1>
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setShowDisciplineMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 dark:bg-neutral-900/80 border border-slate-200/80 dark:border-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-200 active:scale-95 transition-all max-w-[170px]"
              >
                <SlidersHorizontal
                  size={12}
                  className="text-slate-500 dark:text-neutral-400 shrink-0"
                />
                <span className="truncate">
                  {disciplineFilter.length === 0
                    ? "Alle Sportarten"
                    : disciplineFilter.length <= 2
                    ? disciplineFilter
                        .map((k) => getDisciplineMeta(k).label)
                        .join(", ")
                    : `${disciplineFilter.length} Sportarten`}
                </span>
                <ChevronDown
                  size={13}
                  className={`text-slate-500 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${
                    showDisciplineMenu ? "rotate-180" : ""
                  }`}
                />
              </button>
              <Button
                size="sm"
                variant="flat"
                radius="full"
                onPress={() => {
                  setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                  setSelectedDate(today);
                }}
                className="text-xs font-semibold shrink-0"
              >
                Heute
              </Button>
            </div>
          </div>

          {showDisciplineMenu && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl p-2.5 backdrop-blur-2xl bg-white/95 dark:bg-neutral-900/95 border border-slate-200/80 dark:border-neutral-800 shadow-2xl shadow-slate-900/15 dark:shadow-black/50">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDisciplineFilter([])}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-semibold transition-all ${
                    disciplineFilter.length === 0
                      ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm"
                      : "bg-slate-100/80 dark:bg-neutral-800/70 border-slate-200/70 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                  }`}
                >
                  {disciplineFilter.length === 0 && <Check size={12} />}
                  <span>Alle</span>
                </button>
                {DISCIPLINE_LIST.map((d) => {
                  const DIcon = Icons[d.icon] || Icons.Dumbbell;
                  const active = disciplineFilter.includes(d.key);
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() =>
                        setDisciplineFilter((prev) =>
                          prev.includes(d.key)
                            ? prev.filter((x) => x !== d.key)
                            : [...prev, d.key]
                        )
                      }
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-semibold transition-all ${
                        active
                          ? `${d.badgeClass} shadow-sm`
                          : "bg-slate-100/80 dark:bg-neutral-800/70 border-slate-200/70 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                      }`}
                    >
                      <DIcon size={13} className="shrink-0" />
                      <span className="truncate">{d.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* Active Split Banner for Selected Date + Planner Trigger */}
        <section className="rounded-2xl p-3 backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-500 shrink-0">
              <Dumbbell size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                Split: {activeSplitObj.label}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                {activeSplitForSelected?.daysPerWeek || 4}x / Woche · aktiv am{" "}
                {selectedDate.getDate()}.{selectedDate.getMonth() + 1}.
              </div>
            </div>
          </div>
          <Button
            size="sm"
            variant="flat"
            radius="full"
            startContent={<CalendarRange size={14} />}
            onPress={openSplitPlanner}
            className="text-xs font-semibold shrink-0"
          >
            Split planen
          </Button>
        </section>

        {/* Month Grid */}
        <section className="rounded-2xl p-3.5 backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 space-y-3">
          <div className="flex items-center justify-between">
            <Button
              isIconOnly
              size="sm"
              variant="light"
              radius="full"
              onPress={() => shiftMonth(-1)}
            >
              <ChevronLeft size={18} />
            </Button>
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {monthTitle}
            </span>
            <Button
              isIconOnly
              size="sm"
              variant="light"
              radius="full"
              onPress={() => shiftMonth(1)}
            >
              <ChevronRight size={18} />
            </Button>
          </div>

          <div
            onTouchStart={handleCalTouchStart}
            onTouchMove={handleCalTouchMove}
            onTouchEnd={handleCalTouchEnd}
            onTouchCancel={handleCalTouchEnd}
            className="overflow-hidden"
          >
            <div
              key={`${viewMonth.getFullYear()}-${viewMonth.getMonth()}`}
              style={{
                transform: calDragX !== 0 ? `translateX(${calDragX}px)` : undefined,
                opacity: calDragX !== 0 ? Math.max(0.72, 1 - Math.abs(calDragX) / 280) : undefined,
                transition:
                  calDragX === 0
                    ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease"
                    : "none",
              }}
              className={`grid grid-cols-7 gap-1 text-center ${
                monthSlideDir === "next"
                  ? "animate-slide-in-right"
                  : monthSlideDir === "prev"
                  ? "animate-slide-in-left"
                  : ""
              }`}
            >
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="text-[11px] font-semibold text-slate-400 dark:text-neutral-500 py-1"
              >
                {w}
              </div>
            ))}

            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="aspect-square" />;
              const isSelected = cell.iso === selectedISO;
              const isToday = cell.iso === todayISO;
              const inTestWeek = isDateInTestWeek(cell.iso);
              const hasLoggedTest = cell.tests.length > 0;
              const hasTest = hasLoggedTest || inTestWeek;
              const uniqueDiscs = Array.from(
                new Set(cell.sessions.map((s) => s.discipline || "gym"))
              );

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.date)}
                  className={`aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs transition-all relative ${
                    isSelected
                      ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold shadow-md shadow-indigo-500/30"
                      : isToday
                      ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-bold"
                      : cell.sessions.length > 0 || hasLoggedTest
                      ? "bg-slate-100/80 dark:bg-neutral-800/80 text-slate-800 dark:text-neutral-100 font-semibold"
                      : inTestWeek
                      ? "text-slate-600 dark:text-neutral-300 hover:bg-slate-100/60 dark:hover:bg-neutral-800/40"
                      : "text-slate-500 dark:text-neutral-400 hover:bg-slate-100/60 dark:hover:bg-neutral-800/40"
                  }`}
                >
                  <span>{cell.day}</span>
                  {(uniqueDiscs.length > 0 || hasTest) && (
                    <div className="flex items-center gap-0.5">
                      {hasTest && (
                        <span
                          className={`rounded-full ${
                            hasLoggedTest ? "w-1.5 h-1.5" : "w-1 h-1"
                          } ${
                            isSelected
                              ? "bg-amber-300"
                              : hasLoggedTest
                              ? "bg-amber-400"
                              : "bg-amber-400/65"
                          }`}
                        />
                      )}
                      {uniqueDiscs.slice(0, 3).map((dKey) => {
                        const meta = getDisciplineMeta(dKey);
                        return (
                          <span
                            key={dKey}
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? "bg-white" : meta.dotClass
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
            </div>
          </div>
        </section>

        {/* Selected Day Details (Testtage + Sessions) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              {selectedDateLabel}
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditSession(null);
                setShowLogModal(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Plus size={14} /> Nachtragen
            </button>
          </div>

          {isSelectedPlannedTest && selectedTests.length === 0 && (
            <div className="px-1 flex items-center gap-2 text-xs text-amber-600/85 dark:text-amber-400/85">
              <Trophy size={13} className="shrink-0" />
              <span>
                Testwoche geplant · Gewichte &amp; Zeiten werden pro Split-Tag getrackt.
              </span>
            </div>
          )}

          {selectedTests.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl p-3.5 bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-500 shrink-0">
                  <Trophy size={16} />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    Testtag{t.splitDay || t.split_day ? ` · ${t.splitDay || t.split_day}` : ""}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {(t.results || []).map((r, i) => (
                      <span
                        key={`${r.name}-${i}`}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-white/80 dark:bg-neutral-900/80 text-slate-800 dark:text-neutral-200 font-medium"
                      >
                        {r.name}:{" "}
                        {r.weight != null ? `${r.weight}kg` : ""}
                        {r.weight != null && r.reps != null ? " × " : ""}
                        {r.reps != null ? `${r.reps} Wdh` : ""}
                      </span>
                    ))}
                  </div>
                  {t.notes && (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1 italic">
                      „{t.notes}“
                    </p>
                  )}
                </div>
              </div>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                color="danger"
                aria-label="Testtag löschen"
                onPress={() =>
                  showConfirmToast({
                    id: `delete-test-${t.id}`,
                    title: "Testtag löschen?",
                    description: "Dieses Testtag-Ergebnis wird dauerhaft entfernt.",
                    confirmLabel: "Löschen",
                    tone: "danger",
                    onConfirm: () => deleteTestDay(t.id),
                  })
                }
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}

          {selectedSessions.length === 0 && selectedTests.length === 0 ? (
            <div className="py-6 px-4 text-center text-xs text-slate-400 dark:text-neutral-500">
              Kein Training an diesem Tag geloggt.
            </div>
          ) : (
            <div className="space-y-2">
              {selectedSessions.map((s) => {
                const meta = getDisciplineMeta(s.discipline);
                const DIcon = Icons[meta.icon] || Icons.Dumbbell;
                const pace =
                  s.discipline === "running"
                    ? formatPace(s.distance, s.duration)
                    : s.discipline === "swimming"
                    ? formatSwimPace(s.distance, s.duration)
                    : s.discipline === "bike"
                    ? formatBikeSpeed(s.distance, s.duration)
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
                          {s.duration > 0 && <span>{s.duration} min</span>}
                          {s.distance > 0 && (
                            <span>
                              · {s.distance}
                              {s.discipline === "running" || s.discipline === "bike"
                                ? " km"
                                : " m"}
                            </span>
                          )}
                          {pace && <span>({pace})</span>}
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
                          setShowLogModal(true);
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
      </main>

      {/* BottomNav is rendered persistently in App.jsx */}

      <HabitIntensityModal
        isOpen={showLogModal}
        habit={null}
        date={selectedDate}
        editSession={editSession}
        onClose={() => {
          setShowLogModal(false);
          setEditSession(null);
        }}
      />

      {/* Split Schedule Modal */}
      <Modal
        isOpen={showSplitModal}
        onOpenChange={setShowSplitModal}
        placement="bottom-center"
        backdrop="blur"
        scrollBehavior="inside"
        className="max-w-full sm:max-w-md m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[88dvh]">
          {(onClose) => (
            <>
              <SheetHandle onClose={onClose} />
              <ModalHeader className="font-bold pt-2">Split-Wechsel planen</ModalHeader>
              <ModalBody className="space-y-4">
                <Input
                  type="date"
                  label="Gültig ab Datum"
                  labelPlacement="outside"
                  value={planDate}
                  onValueChange={setPlanDate}
                  variant="bordered"
                />

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Split
                  </label>
                  <div className="space-y-1.5">
                    {GYM_SPLIT_LIST.map((s) => {
                      const active = planSplit === s.key;
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setPlanSplit(s.key)}
                          className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                            active
                              ? "bg-indigo-500/15 border-indigo-500/50 text-slate-900 dark:text-white"
                              : "bg-slate-50 dark:bg-neutral-800/60 border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-300"
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-sm">{s.label}</div>
                            <div className="text-[11px] opacity-75">
                              {s.days.join(" → ")}
                            </div>
                          </div>
                          {active && <CheckCircle2 size={16} className="text-indigo-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Gym-Tage pro Woche
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPlanDays(n)}
                        className={`py-2 rounded-xl text-sm font-bold border transition-all ${
                          planDays === n
                            ? "bg-indigo-500 text-white border-indigo-500"
                            : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>

                {(splitSchedule || []).length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-neutral-800">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                      Geplante Wechsel
                    </label>
                    {splitSchedule.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 dark:bg-neutral-800/60"
                      >
                        <span>
                          Ab <strong>{item.startDate}</strong>:{" "}
                          {(GYM_SPLITS[item.split] || GYM_SPLITS.ppl).shortLabel} ({item.daysPerWeek}x)
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteSplitChange(item.id)}
                          className="text-rose-500 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Schließen
                </Button>
                <Button
                  className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold"
                  onPress={() => {
                    addSplitChange({
                      startDate: planDate,
                      split: planSplit,
                      daysPerWeek: planDays,
                    });
                    onClose();
                  }}
                >
                  Speichern
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
