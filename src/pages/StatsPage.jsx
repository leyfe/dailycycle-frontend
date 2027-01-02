// src/pages/StatsPage.jsx
import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Chip,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@nextui-org/react";
import * as Icons from "lucide-react";
import {
  Flame,
  Clock,
  Activity,
  Route,
  Trash2,
  Trophy,
  Sparkles,
  TrendingUp,
  ChevronDown,
  Scale,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import { toast } from "react-hot-toast";
import BottomNav from "../components/layout/BottomNav";
import Background from "../components/ui/Background";
import SheetHandle from "../components/ui/SheetHandle";
import HabitIntensityModal from "../components/habits/HabitIntensityModal";
import TestDayModal from "../components/gym/TestDayModal";
import { AppContext } from "../context/AppContext";
import { addDays, toISO } from "../components";
import { computeChallengeProgress } from "@/utils/challengeUtils";
import {
  DISCIPLINE_LIST,
  getDisciplineMeta,
  formatPace,
  formatSwimPace,
  formatExerciseSummary,
  inferDiscipline,
} from "@/utils/trainingConfig";
import { GYM_SPLITS } from "@/utils/gymSplits";

const RANGES = [
  { key: "7", label: "7T", days: 7 },
  { key: "30", label: "30T", days: 30 },
  { key: "90", label: "90T", days: 90 },
  { key: "all", label: "Alle", days: null },
];

function ProgressionChart({
  points,
  gradId,
  trendStatus = "flat",
  invertY = false,
  formatVal = (v) => v,
  emptyText = "Ab 2 Einträgen erscheint hier der Verlaufs-Graph.",
}) {
  if (!points || points.length < 2) {
    return (
      <p className="text-[11px] text-slate-500 dark:text-neutral-400">
        {emptyText}
      </p>
    );
  }

  const pts = points.slice(-10);
  const vals = pts.map((p) => Number(p.value || 0));
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = maxV - minV || 1;
  const w = 280;
  const h = 78;
  const padX = 16;
  const padY = 16;
  const coords = pts.map((p, i) => {
    const x =
      pts.length === 1 ? w / 2 : padX + (i / (pts.length - 1)) * (w - padX * 2);
    const norm = (Number(p.value || 0) - minV) / span;
    const y = invertY
      ? padY + norm * (h - padY * 2)
      : h - padY - norm * (h - padY * 2);
    return { x, y, ...p };
  });
  const linePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPoints = `${coords[0].x},${h} ${linePoints} ${coords[coords.length - 1].x},${h}`;
  const strokeColor =
    trendStatus === "up"
      ? "#10b981"
      : trendStatus === "down"
      ? "#f43f5e"
      : "#6366f1";

  return (
    <div className="space-y-1">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={areaPoints} fill={`url(#${gradId})`} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />
        {coords.map((c, idx) => (
          <g key={`${c.date || c.label}-${idx}`}>
            <circle
              cx={c.x}
              cy={c.y}
              r="3.8"
              fill={strokeColor}
              className="stroke-white dark:stroke-neutral-900"
              strokeWidth="1.5"
            />
            <text
              x={c.x}
              y={c.y - 8}
              textAnchor="middle"
              className="fill-slate-600 dark:fill-neutral-300 text-[9px] font-bold"
            >
              {formatVal(c.value, c)}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-slate-400 px-1">
        <span>{pts[0].label || pts[0].date}</span>
        <span>{pts[pts.length - 1].label || pts[pts.length - 1].date}</span>
      </div>
    </div>
  );
}

function CarouselSection({ title, children }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(null);
  const [dragX, setDragX] = useState(0);
  const [boxHeight, setBoxHeight] = useState(null);
  const contentRef = React.useRef(null);
  const touchStartX = React.useRef(null);
  const touchStartY = React.useRef(null);
  const dragLocked = React.useRef(null);
  const items = React.Children.toArray(children).filter(Boolean);
  const safeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));

  React.useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => setBoxHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [safeIdx, items.length]);

  if (items.length === 0) return null;

  const goTo = (nextIdx) => {
    if (nextIdx === safeIdx) return;
    setSlideDir(nextIdx > safeIdx ? "next" : "prev");
    setActiveIdx(nextIdx);
  };

  const handleTouchStart = (e) => {
    if (e.target.closest(".overflow-x-auto")) {
      touchStartX.current = null;
      return;
    }
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    dragLocked.current = null;
  };

  const handleTouchMove = (e) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (dragLocked.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      dragLocked.current = Math.abs(dx) > Math.abs(dy);
    }
    if (dragLocked.current !== true) return;
    const atEdge = (safeIdx === 0 && dx > 0) || (safeIdx === items.length - 1 && dx < 0);
    const damped = atEdge ? dx * 0.22 : dx * 0.55;
    setDragX(Math.max(-90, Math.min(90, damped)));
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const wasHorizontal = dragLocked.current === true;
    touchStartX.current = null;
    touchStartY.current = null;
    dragLocked.current = null;
    setDragX(0);
    if (wasHorizontal && Math.abs(dx) > 45) {
      if (dx < 0 && safeIdx < items.length - 1) goTo(safeIdx + 1);
      else if (dx > 0 && safeIdx > 0) goTo(safeIdx - 1);
    }
  };

  return (
    <section className="space-y-2 overflow-x-hidden">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400 px-1">
        {title}
      </h2>
      <div
        style={boxHeight != null ? { height: `${boxHeight}px` } : undefined}
        className="overflow-hidden transition-[height] duration-300 ease-out"
        onTouchStart={items.length > 1 ? handleTouchStart : undefined}
        onTouchMove={items.length > 1 ? handleTouchMove : undefined}
        onTouchEnd={items.length > 1 ? handleTouchEnd : undefined}
        onTouchCancel={items.length > 1 ? handleTouchEnd : undefined}
      >
        <div
          ref={contentRef}
          key={safeIdx}
          style={{
            transform: dragX !== 0 ? `translateX(${dragX}px)` : undefined,
            opacity: dragX !== 0 ? Math.max(0.72, 1 - Math.abs(dragX) / 280) : undefined,
            transition: dragX === 0 ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease" : "none",
          }}
          className={
            slideDir === "next"
              ? "animate-slide-in-right"
              : slideDir === "prev"
              ? "animate-slide-in-left"
              : ""
          }
        >
          {items[safeIdx]}
        </div>
      </div>
      {items.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Kachel ${i + 1}`}
              onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === safeIdx
                  ? "w-4 bg-indigo-500"
                  : "w-1.5 bg-slate-300 dark:bg-neutral-700"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function StatsPage() {
  const {
    habits,
    completions,
    sessions,
    activeSession,
    deleteSession,
    trainingStreak,
    detailedStreaks,
    gymConfig,
    testDays,
    challenges,
    bodyWeights,
    logBodyWeight,
    testIntervalDays,
    setTestIntervalDays,
    isSplitTestDue,
    getDaysSinceLastTestForSplit,
  } = useContext(AppContext);

  const [rangeKey, setRangeKey] = useState("30");
  const [disciplineFilter, setDisciplineFilter] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("dailycycle.stats.disciplines") || "[]"
      );
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "dailycycle.stats.disciplines",
        JSON.stringify(disciplineFilter)
      );
    } catch {}
  }, [disciplineFilter]);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [selectedSplitFocus, setSelectedSplitFocus] = useState(null);
  const [runMetric, setRunMetric] = useState("distance");
  const [runEnvFilter, setRunEnvFilter] = useState("all");
  const [showLastRunDetail, setShowLastRunDetail] = useState(false);
  const [activeKpiModal, setActiveKpiModal] = useState(null);
  const [overallMetric, setOverallMetric] = useState("count");
  const [volumeScope, setVolumeScope] = useState("month");
  const [volumeMonth, setVolumeMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [volumeYear, setVolumeYear] = useState(() =>
    String(new Date().getFullYear())
  );
  const [weightInput, setWeightInput] = useState("");
  const [weightDate, setWeightDate] = useState(() => toISO(new Date()));
  const [showWeightEntry, setShowWeightEntry] = useState(false);
  const [selectedTestExercise, setSelectedTestExercise] = useState(null);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showDisciplineMenu, setShowDisciplineMenu] = useState(false);
  const disciplineDropdownRef = React.useRef(null);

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

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const todayISO = useMemo(() => toISO(today), [today]);

  const challengeBadges = useMemo(() => {
    const list = computeChallengeProgress(challenges, sessions)
      .filter((ch) => ch.achieved || (ch.endISO && ch.endISO < todayISO))
      .filter((ch) => {
        if (disciplineFilter.length === 0) return true;
        const chDisc = ch.discipline || (ch.unit === "km" ? "running" : "free");
        return disciplineFilter.includes(chDisc);
      });

    const clusters = new Map();
    for (const ch of list) {
      const exKey = String(ch.exerciseName || "").trim().toLowerCase();
      const discKey = ch.discipline || (ch.unit === "km" ? "running" : "free");
      const key = `${ch.mode}|${ch.unit}|${Number(ch.target || 0)}|${exKey}|${discKey}`;
      const baseTitle = String(ch.title || "")
        .replace(/\s*\([^)]*\)\s*$/, "")
        .trim();

      const existing = clusters.get(key);
      if (!existing) {
        clusters.set(key, {
          key,
          title: baseTitle || ch.title,
          mode: ch.mode,
          target: ch.target,
          targetCount: ch.targetCount,
          uLabel: ch.uLabel,
          bestCurrent: ch.current,
          wonCount: ch.achieved ? 1 : 0,
          totalCount: 1,
          latestEndISO: ch.endISO || "",
        });
      } else {
        existing.totalCount += 1;
        if (ch.achieved) existing.wonCount += 1;
        if (Number(ch.current || 0) > Number(existing.bestCurrent || 0)) {
          existing.bestCurrent = ch.current;
        }
        if ((ch.endISO || "") > existing.latestEndISO) {
          existing.latestEndISO = ch.endISO || "";
        }
      }
    }

    return Array.from(clusters.values()).sort(
      (a, b) =>
        (b.wonCount > 0 ? 1 : 0) - (a.wonCount > 0 ? 1 : 0) ||
        b.wonCount - a.wonCount ||
        (a.latestEndISO < b.latestEndISO ? 1 : -1)
    );
  }, [challenges, sessions, todayISO, disciplineFilter]);

  const cutoffISO = useMemo(() => {
    const r = RANGES.find((x) => x.key === rangeKey);
    if (!r?.days) return null;
    return toISO(addDays(today, -(r.days - 1)));
  }, [rangeKey, today]);

  const filteredSessions = useMemo(() => {
    return (sessions || [])
      .filter((s) => (!cutoffISO ? true : s.date >= cutoffISO))
      .filter((s) =>
        disciplineFilter.length === 0
          ? true
          : disciplineFilter.includes(s.discipline)
      )
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [sessions, cutoffISO, disciplineFilter]);

  const weeksInRange = useMemo(() => {
    const r = RANGES.find((x) => x.key === rangeKey);
    if (r?.days) return Math.max(1, r.days / 7);
    if (!filteredSessions.length) return 1;
    const oldest = filteredSessions[filteredSessions.length - 1]?.date;
    if (!oldest) return 1;
    const diffDays = Math.max(
      1,
      Math.round((today - new Date(`${oldest}T00:00:00`)) / 86400000) + 1
    );
    return Math.max(1, diffDays / 7);
  }, [rangeKey, filteredSessions, today]);

  const completionStats = useMemo(() => {
    let count = 0;
    const byDate = {};
    for (const h of habits) {
      const disc = inferDiscipline(h);
      if (disciplineFilter.length > 0 && !disciplineFilter.includes(disc)) continue;
      const map = completions?.[h.id] || {};
      for (const [iso, val] of Object.entries(map)) {
        if (Number(val) <= 0) continue;
        if (cutoffISO && iso < cutoffISO) continue;
        count += Number(val);
        byDate[iso] = (byDate[iso] || 0) + Number(val);
      }
    }
    return { count, byDate };
  }, [habits, completions, cutoffISO, disciplineFilter]);

  const kpis = useMemo(() => {
    const totalSessions = filteredSessions.length;
    const totalMinutes = filteredSessions.reduce(
      (sum, s) => sum + Number(s.duration || 0),
      0
    );
    const runKm = filteredSessions
      .filter((s) => s.discipline === "running")
      .reduce((sum, s) => sum + Number(s.distance || 0), 0);
    const swimM = filteredSessions
      .filter((s) => s.discipline === "swimming")
      .reduce((sum, s) => sum + Number(s.distance || 0), 0);

    return { totalSessions, totalMinutes, runKm, swimM };
  }, [filteredSessions]);

  // Exercise aggregation (only exercises actually logged)
  const exerciseStats = useMemo(() => {
    const map = new Map();
    for (const s of filteredSessions) {
      for (const ex of s.exercises || []) {
        if (!ex?.name) continue;
        const key = ex.name.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: ex.name.trim(),
            totalReps: 0,
            maxWeight: null,
            est1RM: null,
            sessionsCount: 0,
            history: [],
          });
        }
        const entry = map.get(key);
        const list = Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;
        let sessionReps = 0;
        let sessionMaxW = null;
        if (list) {
          for (const st of list) {
            const r = Number(st.reps || 0);
            sessionReps += r;
            const w = st.weight !== null && st.weight !== "" && st.weight !== undefined ? Number(st.weight) : null;
            if (w !== null && !Number.isNaN(w) && w > 0) {
              if (sessionMaxW === null || w > sessionMaxW) sessionMaxW = w;
              if (r > 0) {
                const e1rm = Math.round(w * (1 + r / 30));
                if (entry.est1RM === null || e1rm > entry.est1RM) {
                  entry.est1RM = e1rm;
                }
              }
            }
          }
        } else {
          const sets = Number(ex.sets || 0);
          const reps = Number(ex.reps || 0);
          sessionReps = sets > 0 && reps > 0 ? sets * reps : reps;
          const w = ex.weight !== null && ex.weight !== "" && ex.weight !== undefined ? Number(ex.weight) : null;
          if (w !== null && !Number.isNaN(w) && w > 0) {
            sessionMaxW = w;
            if (reps > 0) {
              const e1rm = Math.round(w * (1 + reps / 30));
              if (entry.est1RM === null || e1rm > entry.est1RM) {
                entry.est1RM = e1rm;
              }
            }
          }
        }

        entry.totalReps += sessionReps;
        if (sessionMaxW !== null && (entry.maxWeight === null || sessionMaxW > entry.maxWeight)) {
          entry.maxWeight = sessionMaxW;
        }
        entry.sessionsCount += 1;
        entry.history.push({
          date: s.date,
          summary: formatExerciseSummary(ex),
          sessionReps,
          maxWeight: sessionMaxW,
        });
      }
    }

    return Array.from(map.values())
      .map((item) => {
        const hasWeight = item.history.some((h) => h.maxWeight !== null);
        const points = [...item.history]
          .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0))
          .filter((h) => (hasWeight ? h.maxWeight !== null : h.sessionReps > 0))
          .map((h) => ({
            date: h.date,
            value: hasWeight ? h.maxWeight : h.sessionReps,
            unit: hasWeight ? "kg" : "Wdh",
          }));

        const latest = points[points.length - 1] || null;
        const first = points[0] || null;
        const prev = points.length >= 2 ? points[points.length - 2] : null;
        const deltaTotal =
          points.length >= 2
            ? Number((latest.value - first.value).toFixed(1))
            : null;
        const deltaLast = prev
          ? Number((latest.value - prev.value).toFixed(1))
          : null;

        let trendStatus = "single";
        if (points.length >= 2) {
          if (deltaTotal > 0 || (deltaTotal === 0 && deltaLast > 0)) {
            trendStatus = "up";
          } else if (deltaTotal < 0) {
            trendStatus = "down";
          } else {
            trendStatus = "flat";
          }
        }

        return {
          ...item,
          avgRepsPerWeek: Math.round(item.totalReps / weeksInRange),
          points,
          latest,
          deltaTotal,
          deltaLast,
          trendStatus,
        };
      })
      .sort((a, b) => b.totalReps - a.totalReps);
  }, [filteredSessions, weeksInRange]);

  // Dedicated breakdown for Free-training exercises (Liegestütze, Sit-Ups, Klimmzüge, ...)
  const freeExerciseStats = useMemo(() => {
    const map = new Map();
    for (const s of filteredSessions) {
      if (s.discipline !== "free") continue;
      for (const ex of s.exercises || []) {
        if (!ex?.name) continue;
        const key = ex.name.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: ex.name.trim(),
            totalReps: 0,
            bestSessionReps: 0,
            sessionsCount: 0,
          });
        }
        const entry = map.get(key);
        const list =
          Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;
        const sessionReps = list
          ? list.reduce((sum, st) => sum + Number(st.reps || 0), 0)
          : Number(ex.sets || 1) * Number(ex.reps || 0);

        entry.totalReps += sessionReps;
        if (sessionReps > entry.bestSessionReps) {
          entry.bestSessionReps = sessionReps;
        }
        entry.sessionsCount += 1;
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        avgPerWeek: Math.round(item.totalReps / weeksInRange),
      }))
      .sort((a, b) => b.totalReps - a.totalReps);
  }, [filteredSessions, weeksInRange]);

  const activeExerciseDetail = useMemo(() => {
    if (!exerciseStats.length) return null;
    if (selectedExercise) {
      const found = exerciseStats.find((e) => e.name === selectedExercise);
      if (found) return found;
    }
    return exerciseStats[0];
  }, [exerciseStats, selectedExercise]);

  // Gesamt-Trend passend zum gewählten Zeitraum-Filter (7T, 30T, 90T, Alle)
  const overallTrend = useMemo(() => {
    const buckets = [];
    const rangeLabel = RANGES.find((r) => r.key === rangeKey)?.label || "30T";

    if (rangeKey === "7") {
      for (let d = 6; d >= 0; d--) {
        const dt = addDays(today, -d);
        const iso = toISO(dt);
        const label = `${dt.getDate()}.${dt.getMonth() + 1}.`;
        const inDay = filteredSessions.filter((s) => s.date === iso);
        const minutes = inDay.reduce((sum, s) => sum + Number(s.duration || 0), 0);
        buckets.push({ date: iso, label, count: inDay.length, minutes });
      }
    } else {
      const numWeeks =
        rangeKey === "30"
          ? 4
          : rangeKey === "90"
          ? 12
          : Math.min(24, Math.max(4, Math.ceil(weeksInRange)));
      const currentMonday = new Date(today);
      currentMonday.setDate(currentMonday.getDate() - ((currentMonday.getDay() + 6) % 7));

      for (let w = numWeeks - 1; w >= 0; w--) {
        const start = addDays(currentMonday, -w * 7);
        const end = addDays(start, 6);
        const startISO = toISO(start);
        const endISO = toISO(end);
        const label = `${start.getDate()}.${start.getMonth() + 1}.`;
        const inWeek = filteredSessions.filter(
          (s) => s.date >= startISO && s.date <= endISO
        );
        const minutes = inWeek.reduce((sum, s) => sum + Number(s.duration || 0), 0);
        buckets.push({ date: startISO, label, count: inWeek.length, minutes });
      }
    }

    const todayISO = toISO(today);
    const compDays = rangeKey === "all" ? 30 : Number(rangeKey);
    const curStartISO = toISO(addDays(today, -(compDays - 1)));
    const prevStartISO = toISO(addDays(today, -(compDays * 2 - 1)));

    const matchingAll = (sessions || []).filter((s) =>
      disciplineFilter.length === 0
        ? true
        : disciplineFilter.includes(s.discipline)
    );
    const curSessions = matchingAll.filter(
      (s) => s.date >= curStartISO && s.date <= todayISO
    );
    const prevSessions = matchingAll.filter(
      (s) => s.date >= prevStartISO && s.date < curStartISO
    );

    const lastCount = curSessions.length;
    const prevCount = prevSessions.length;
    const lastMin = curSessions.reduce((s, x) => s + Number(x.duration || 0), 0);
    const prevMin = prevSessions.reduce((s, x) => s + Number(x.duration || 0), 0);

    const totalCount = filteredSessions.length;
    const totalMin = filteredSessions.reduce(
      (s, x) => s + Number(x.duration || 0),
      0
    );

    const deltaCount = lastCount - prevCount;
    const deltaMin = lastMin - prevMin;
    const hasMinutes =
      buckets.some((w) => w.minutes > 0) || lastMin > 0 || prevMin > 0;
    const activeVal = overallMetric === "minutes" && hasMinutes ? deltaMin : deltaCount;
    const trendStatus =
      lastCount + prevCount < 2
        ? "single"
        : activeVal > 0
        ? "up"
        : activeVal < 0
        ? "down"
        : "flat";

    const periodLabels =
      rangeKey === "all"
        ? { recent: "Letzte 30 Tage", earlier: "Vorherige 30 Tage" }
        : { recent: `Aktuelle ${compDays} Tage`, earlier: `Vorherige ${compDays} Tage` };

    return {
      weeks: buckets,
      rangeLabel,
      periodLabels,
      totalCount,
      totalMin,
      lastCount,
      prevCount,
      deltaCount,
      lastMin,
      prevMin,
      deltaMin,
      hasMinutes,
      trendStatus,
      points: buckets.map((w) => ({
        date: w.date,
        label: w.label,
        value: overallMetric === "minutes" && hasMinutes ? w.minutes : w.count,
      })),
    };
  }, [sessions, filteredSessions, disciplineFilter, rangeKey, weeksInRange, today, overallMetric]);

  // Gym Split-Tage Verlauf (Volumen / Wdh / Dauer pro Split-Tag)
  const splitStats = useMemo(() => {
    const map = new Map();
    const gymList = [...filteredSessions]
      .filter((s) => s.discipline === "gym")
      .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0));

    for (const s of gymList) {
      const focusName = (s.focus || "Gym Allgemein").trim();
      if (!map.has(focusName)) {
        map.set(focusName, { focus: focusName, sessions: [] });
      }
      let volumeKg = 0;
      let totalReps = 0;
      for (const ex of s.exercises || []) {
        const list =
          Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;
        if (list) {
          for (const st of list) {
            const reps = Number(st.reps || 0);
            const w = st.weight != null && st.weight !== "" ? Number(st.weight) : 0;
            totalReps += reps;
            if (w > 0 && reps > 0) volumeKg += w * reps;
          }
        } else {
          const sets = Number(ex.sets || 1);
          const reps = Number(ex.reps || 0);
          const w = ex.weight != null && ex.weight !== "" ? Number(ex.weight) : 0;
          totalReps += sets * reps;
          if (w > 0 && reps > 0) volumeKg += w * reps * sets;
        }
      }
      map.get(focusName).sessions.push({
        date: s.date,
        volumeKg: Math.round(volumeKg),
        totalReps,
        duration: Number(s.duration || 0),
        exCount: (s.exercises || []).length,
      });
    }

    return Array.from(map.values())
      .map((item) => {
        const hasVol = item.sessions.some((x) => x.volumeKg > 0);
        const hasReps = item.sessions.some((x) => x.totalReps > 0);
        const unit = hasVol ? "kg Vol." : hasReps ? "Wdh" : "min";
        const points = item.sessions.map((x) => ({
          date: x.date,
          value: hasVol ? x.volumeKg : hasReps ? x.totalReps : x.duration,
          unit,
        }));
        const latest = points[points.length - 1] || null;
        const first = points[0] || null;
        const deltaTotal =
          points.length >= 2 ? Math.round(latest.value - first.value) : null;
        const trendStatus =
          points.length < 2
            ? "single"
            : deltaTotal > 0
            ? "up"
            : deltaTotal < 0
            ? "down"
            : "flat";
        const avgDur = item.sessions.length
          ? Math.round(
              item.sessions.reduce((s, x) => s + x.duration, 0) / item.sessions.length
            )
          : 0;

        return {
          ...item,
          unit,
          points,
          latest,
          deltaTotal,
          trendStatus,
          avgDur,
          count: item.sessions.length,
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [filteredSessions]);

  const activeSplitDetail = useMemo(() => {
    if (!splitStats.length) return null;
    if (selectedSplitFocus) {
      const found = splitStats.find((s) => s.focus === selectedSplitFocus);
      if (found) return found;
    }
    return splitStats[0];
  }, [splitStats, selectedSplitFocus]);

  // Laufen Verlauf (mehr km, länger, schnellere Pace)
  const runningStats = useMemo(() => {
    const allRuns = [...filteredSessions].filter(
      (s) => s.discipline === "running"
    );
    if (!allRuns.length) return null;

    const runs = allRuns
      .filter(
        (s) =>
          runEnvFilter === "all" ||
          (s.environment || "outdoor") === runEnvFilter
      )
      .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0))
      .map((s) => {
        const km = Number(s.distance || 0);
        const min = Number(s.duration || 0);
        const paceMin = km > 0 && min > 0 ? min / km : null;
        return { date: s.date, km, min, paceMin };
      });

    const totalKm = runs.reduce((s, r) => s + r.km, 0);
    const totalMin = runs.reduce((s, r) => s + r.min, 0);
    const bestKm = runs.length ? Math.max(...runs.map((r) => r.km)) : 0;
    const bestMin = runs.length ? Math.max(...runs.map((r) => r.min)) : 0;
    const validPaces = runs.filter((r) => r.paceMin !== null);
    const bestPaceMin = validPaces.length
      ? Math.min(...validPaces.map((r) => r.paceMin))
      : null;

    const distRuns = runs.filter((r) => r.km > 0);
    const durRuns = runs.filter((r) => r.min > 0);

    const deltaKm =
      distRuns.length >= 2
        ? Number((distRuns[distRuns.length - 1].km - distRuns[0].km).toFixed(1))
        : null;
    const deltaMin =
      durRuns.length >= 2
        ? Math.round(durRuns[durRuns.length - 1].min - durRuns[0].min)
        : null;
    const deltaPaceSec =
      validPaces.length >= 2
        ? Math.round(
            (validPaces[validPaces.length - 1].paceMin - validPaces[0].paceMin) * 60
          )
        : null;

    let points = [];
    let trendStatus = "single";
    let unit = "km";
    if (runMetric === "distance") {
      points = distRuns.map((r) => ({ date: r.date, value: r.km }));
      unit = "km";
      if (deltaKm !== null) {
        trendStatus = deltaKm > 0 ? "up" : deltaKm < 0 ? "down" : "flat";
      }
    } else if (runMetric === "duration") {
      points = durRuns.map((r) => ({ date: r.date, value: r.min }));
      unit = "min";
      if (deltaMin !== null) {
        trendStatus = deltaMin > 0 ? "up" : deltaMin < 0 ? "down" : "flat";
      }
    } else {
      points = validPaces.map((r) => ({
        date: r.date,
        value: Number(r.paceMin.toFixed(2)),
      }));
      unit = "min/km";
      if (deltaPaceSec !== null) {
        // Lower pace is faster = improvement ("up")
        trendStatus = deltaPaceSec < 0 ? "up" : deltaPaceSec > 0 ? "down" : "flat";
      }
    }

    return {
      count: runs.length,
      totalKm,
      totalMin,
      bestKm,
      bestMin,
      bestPaceStr: bestPaceMin ? formatPace(1, bestPaceMin) : null,
      deltaKm,
      deltaMin,
      deltaPaceSec,
      points,
      trendStatus,
      unit,
      hasPace: validPaces.length >= 2,
    };
  }, [filteredSessions, runMetric, runEnvFilter]);

  // Letzter Lauf vs. ähnlicher früherer Lauf (gleiche Umgebung bevorzugt, ähnliche Distanz)
  const lastRunComparison = useMemo(() => {
    if (disciplineFilter.length > 0 && !disciplineFilter.includes("running")) {
      return null;
    }
    const validRuns = filteredSessions
      .filter(
        (s) =>
          s.discipline === "running" &&
          Number(s.distance || 0) > 0 &&
          Number(s.duration || 0) > 0
      )
      .sort((a, b) => {
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return Number(b.id || 0) - Number(a.id || 0);
      })
      .map((s) => {
        const km = Number(s.distance);
        const min = Number(s.duration);
        const paceSec = (min * 60) / km;
        return {
          id: s.id,
          date: s.date,
          km,
          min,
          paceSec,
          paceStr: formatPace(km, min),
          environment: s.environment || "outdoor",
          focus: s.focus || "",
        };
      });

    if (validRuns.length === 0) return null;
    const latest = validRuns[0];
    const earlier = validRuns.slice(1);
    if (earlier.length === 0) {
      return { latest, similar: null, sameEnv: true, deltaSec: null };
    }

    const sameEnvRuns = earlier.filter(
      (r) => r.environment === latest.environment
    );
    const pool = sameEnvRuns.length > 0 ? sameEnvRuns : earlier;
    const sameEnv = sameEnvRuns.length > 0;

    let best = pool[0];
    let bestScore = Infinity;
    for (const r of pool) {
      const distDiff = Math.abs(r.km - latest.km) / Math.max(latest.km, 1);
      const focusBonus =
        latest.focus && r.focus && latest.focus === r.focus ? -0.05 : 0;
      const score = distDiff + focusBonus;
      if (score < bestScore) {
        bestScore = score;
        best = r;
      }
    }

    const deltaSec = Math.round(latest.paceSec - best.paceSec);
    const targetSec = Math.max(120, Math.round(latest.paceSec - 2));
    const targetMinPart = Math.floor(targetSec / 60);
    const targetSecPart = String(targetSec % 60).padStart(2, "0");

    // Chronologischer Verlauf ähnlicher Läufe (gleiche Umgebung bevorzugt, ±35% Distanz)
    const closePool = pool.filter(
      (r) => Math.abs(r.km - latest.km) / Math.max(latest.km, 1) <= 0.35
    );
    const historySource = (closePool.length > 0 ? closePool : pool).slice(0, 7);
    const similarHistory = [latest, ...historySource]
      .slice()
      .reverse()
      .map((r) => {
        const sec = Math.round(r.paceSec);
        return {
          date: r.date,
          label: `${r.date.slice(8, 10)}.${r.date.slice(5, 7)}.`,
          value: sec,
          shortPace: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`,
          km: r.km,
        };
      });

    return {
      latest,
      similar: best,
      sameEnv,
      deltaSec,
      targetPaceStr: `${targetMinPart}:${targetSecPart} min/km`,
      similarHistory,
    };
  }, [filteredSessions, disciplineFilter]);

  // Alle Persönlichen Rekorde (PRs) pro Disziplin (bezogen auf Header-Filter)
  const allPRsByDiscipline = useMemo(() => {
    const groups = {
      gym: new Map(),
      free: new Map(),
      running: { maxKm: null, bestPace: null, maxMin: null },
      swimming: { maxM: null, bestPace: null },
      stretching: { maxMin: null },
    };

    for (const s of filteredSessions) {
      const disc = s.discipline || "gym";
      if (disc === "gym" || disc === "free") {
        const map = disc === "gym" ? groups.gym : groups.free;
        for (const ex of s.exercises || []) {
          if (!ex?.name) continue;
          const key = ex.name.trim().toLowerCase();
          const list =
            Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;
          const bestSet = list
            ? list.reduce((acc, st) => {
                const w = Number(st?.weight || 0);
                const r = Number(st?.reps || 0);
                const aw = Number(acc?.weight || 0);
                const ar = Number(acc?.reps || 0);
                return w > aw || (w === aw && r > ar) ? st : acc;
              }, list[0])
            : { weight: ex.weight, reps: ex.reps };
          const w = Number(bestSet?.weight || 0);
          const r = Number(bestSet?.reps || 0);
          if (disc === "gym" && w <= 0 && r <= 0) continue;
          if (disc === "free" && r <= 0) continue;

          const cur = map.get(key);
          const isBetter =
            !cur ||
            (disc === "gym"
              ? w > cur.weight || (w === cur.weight && r > cur.reps)
              : r > cur.reps);
          if (isBetter) {
            map.set(key, {
              name: ex.name.trim(),
              weight: w,
              reps: r,
              date: s.date,
              valueStr:
                disc === "gym"
                  ? w > 0
                    ? `${w} kg${r > 0 ? ` × ${r}` : ""}`
                    : `${r} Wdh`
                  : `${r} Wdh`,
            });
          }
        }
      } else if (disc === "running") {
        const km = Number(s.distance || 0);
        const min = Number(s.duration || 0);
        if (km > 0 && (!groups.running.maxKm || km > groups.running.maxKm.val)) {
          groups.running.maxKm = { name: "Längste Distanz", val: km, valueStr: `${km} km`, date: s.date };
        }
        if (min > 0 && (!groups.running.maxMin || min > groups.running.maxMin.val)) {
          groups.running.maxMin = { name: "Längster Lauf", val: min, valueStr: `${min} min`, date: s.date };
        }
        if (km >= 1 && min > 0) {
          const paceMin = min / km;
          if (!groups.running.bestPace || paceMin < groups.running.bestPace.val) {
            groups.running.bestPace = {
              name: "Schnellste Pace",
              val: paceMin,
              valueStr: formatPace(km, min),
              date: s.date,
            };
          }
        }
      } else if (disc === "swimming") {
        const m = Number(s.distance || 0);
        const min = Number(s.duration || 0);
        if (m > 0 && (!groups.swimming.maxM || m > groups.swimming.maxM.val)) {
          groups.swimming.maxM = { name: "Längste Distanz", val: m, valueStr: `${m} m`, date: s.date };
        }
        if (m >= 100 && min > 0) {
          const pace = min / (m / 100);
          if (!groups.swimming.bestPace || pace < groups.swimming.bestPace.val) {
            groups.swimming.bestPace = {
              name: "Schnellste Pace",
              val: pace,
              valueStr: formatSwimPace(m, min),
              date: s.date,
            };
          }
        }
      } else if (disc === "stretching") {
        const min = Number(s.duration || 0);
        if (min > 0 && (!groups.stretching.maxMin || min > groups.stretching.maxMin.val)) {
          groups.stretching.maxMin = { name: "Längste Einheit", val: min, valueStr: `${min} min`, date: s.date };
        }
      }
    }

    const result = [];
    const gymItems = Array.from(groups.gym.values()).sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
    if (gymItems.length > 0) result.push({ key: "gym", items: gymItems });
    const freeItems = Array.from(groups.free.values()).sort((a, b) => b.reps - a.reps || a.name.localeCompare(b.name));
    if (freeItems.length > 0) result.push({ key: "free", items: freeItems });
    const runItems = [groups.running.maxKm, groups.running.bestPace, groups.running.maxMin].filter(Boolean);
    if (runItems.length > 0) result.push({ key: "running", items: runItems });
    const swimItems = [groups.swimming.maxM, groups.swimming.bestPace].filter(Boolean);
    if (swimItems.length > 0) result.push({ key: "swimming", items: swimItems });
    const stretchItems = [groups.stretching.maxMin].filter(Boolean);
    if (stretchItems.length > 0) result.push({ key: "stretching", items: stretchItems });

    return result;
  }, [filteredSessions]);

  const insights = useMemo(() => {
    const avgSessionsPerWeek = (kpis.totalSessions / weeksInRange).toFixed(1);
    const avgMinutesPerWeek = Math.round(kpis.totalMinutes / weeksInRange);

    const gymSessions = filteredSessions.filter((s) => s.discipline === "gym");
    const avgGymPerWeek = (gymSessions.length / weeksInRange).toFixed(1);
    const gymTarget = gymConfig?.daysPerWeek || 4;
    const gymCompliancePct = Math.min(
      100,
      Math.round((Number(avgGymPerWeek) / gymTarget) * 100)
    );

    return {
      avgSessionsPerWeek,
      avgMinutesPerWeek,
      hasGym: gymSessions.length > 0,
      avgGymPerWeek,
      gymTarget,
      gymCompliancePct,
    };
  }, [kpis, filteredSessions, weeksInRange, gymConfig]);

  const streakBreakdown = useMemo(() => {
    const getMonday = (d) => {
      const copy = new Date(d);
      copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
      copy.setHours(0, 0, 0, 0);
      return copy;
    };

    const formatLastDate = (iso) => {
      if (!iso) return "Noch nie";
      if (iso === todayISO) return "Heute";
      const d = new Date(`${iso}T00:00:00`);
      if (Number.isNaN(d.getTime())) return iso;
      const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
      if (diff === 1) return "Gestern";
      if (diff > 1 && diff < 14) return `vor ${diff} T.`;
      return `${d.getDate()}.${d.getMonth() + 1}.`;
    };

    const activeDatesSet = new Set();
    for (const s of sessions || []) {
      if (s?.date) activeDatesSet.add(s.date);
    }
    for (const hMap of Object.values(completions || {})) {
      for (const [iso, val] of Object.entries(hMap || {})) {
        if (Number(val) > 0) activeDatesSet.add(iso);
      }
    }

    const sortedDates = Array.from(activeDatesSet).sort();
    let bestDays = 0;
    let curDays = 0;
    let prevDateObj = null;
    for (const iso of sortedDates) {
      const d = new Date(`${iso}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      if (prevDateObj && Math.round((d - prevDateObj) / 86400000) === 1) {
        curDays += 1;
      } else {
        curDays = 1;
      }
      if (curDays > bestDays) bestDays = curDays;
      prevDateObj = d;
    }

    const activeWeeksSet = new Set();
    for (const iso of sortedDates) {
      const d = new Date(`${iso}T00:00:00`);
      if (!Number.isNaN(d.getTime())) activeWeeksSet.add(toISO(getMonday(d)));
    }
    const sortedWeeks = Array.from(activeWeeksSet).sort();
    let bestWeeks = 0;
    let curWeeks = 0;
    let prevWeekObj = null;
    for (const wIso of sortedWeeks) {
      const d = new Date(`${wIso}T00:00:00`);
      if (prevWeekObj && Math.round((d - prevWeekObj) / 86400000) === 7) {
        curWeeks += 1;
      } else {
        curWeeks = 1;
      }
      if (curWeeks > bestWeeks) bestWeeks = curWeeks;
      prevWeekObj = d;
    }

    const byWeek = new Map();
    for (const s of sessions || []) {
      if (!s?.date) continue;
      const d = new Date(`${s.date}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const wIso = toISO(getMonday(d));
      if (!byWeek.has(wIso)) byWeek.set(wIso, []);
      byWeek.get(wIso).push(s);
    }

    const allSessionWeeks = Array.from(byWeek.keys()).sort();
    const computeBestWeekStreak = (predicate) => {
      let best = 0;
      let run = 0;
      let prevW = null;
      for (const wIso of allSessionWeeks) {
        const d = new Date(`${wIso}T00:00:00`);
        const ok = predicate(byWeek.get(wIso) || [], wIso);
        if (ok) {
          if (prevW && Math.round((d - prevW) / 86400000) === 7) {
            run += 1;
          } else {
            run = 1;
          }
          if (run > best) best = run;
          prevW = d;
        } else {
          run = 0;
          prevW = null;
        }
      }
      return best;
    };

    const currentWeekISO = toISO(getMonday(today));
    const currentWeekList = byWeek.get(currentWeekISO) || [];

    const activeSplit = GYM_SPLITS[gymConfig?.split] || GYM_SPLITS.ppl;
    const gymTarget = Number(gymConfig?.daysPerWeek || 4);
    const gymThisWeek = currentWeekList.filter((s) => s.discipline === "gym");
    const gymGoalDoneThisWeek = gymThisWeek.length >= gymTarget;
    const bestGymGoalWeeks = Math.max(
      detailedStreaks?.gymGoalWeeks || 0,
      computeBestWeekStreak((list) => {
        const g = list.filter((s) => s.discipline === "gym");
        return g.length >= gymTarget;
      })
    );

    const splitDays = activeSplit.days.map((dayName) => {
      const matching = (sessions || []).filter(
        (s) => s.discipline === "gym" && s.focus === dayName
      );
      const lastIso = matching.reduce(
        (max, s) => (s.date && (!max || s.date > max) ? s.date : max),
        null
      );
      const current = detailedStreaks?.splitDays?.[dayName] || 0;
      const best = Math.max(
        current,
        computeBestWeekStreak((list) =>
          list.some((s) => s.discipline === "gym" && s.focus === dayName)
        )
      );
      const doneThisWeek = currentWeekList.some(
        (s) => s.discipline === "gym" && s.focus === dayName
      );
      return {
        name: dayName,
        current,
        best,
        count: matching.length,
        lastDate: formatLastDate(lastIso),
        doneThisWeek,
      };
    });

    const disciplines = DISCIPLINE_LIST.map((d) => {
      const matching = (sessions || []).filter((s) => s.discipline === d.key);
      const lastIso = matching.reduce(
        (max, s) => (s.date && (!max || s.date > max) ? s.date : max),
        null
      );
      const current = detailedStreaks?.disciplines?.[d.key] || 0;
      const best = Math.max(
        current,
        computeBestWeekStreak((list) => list.some((s) => s.discipline === d.key))
      );
      const thisWeekCount = currentWeekList.filter(
        (s) => s.discipline === d.key
      ).length;
      return {
        ...d,
        current,
        best,
        count: matching.length,
        lastDate: formatLastDate(lastIso),
        thisWeekCount,
        doneThisWeek: thisWeekCount > 0,
      };
    });

    return {
      bestDays: Math.max(bestDays, trainingStreak.days || 0),
      bestWeeks: Math.max(bestWeeks, trainingStreak.weeks || 0),
      splitLabel: activeSplit.label,
      gymGoal: {
        current: detailedStreaks?.gymGoalWeeks || 0,
        best: bestGymGoalWeeks,
        target: gymTarget,
        thisWeekCount: gymThisWeek.length,
        doneThisWeek: gymGoalDoneThisWeek,
      },
      splitDays,
      disciplines,
    };
  }, [sessions, completions, trainingStreak, detailedStreaks, gymConfig, today, todayISO]);

  const distribution = useMemo(() => {
    const total = filteredSessions.length;
    if (total === 0) return [];
    return DISCIPLINE_LIST.map((d) => {
      const count = filteredSessions.filter((s) => s.discipline === d.key).length;
      return {
        ...d,
        count,
        pct: Math.round((count / total) * 100),
      };
    }).filter((d) => d.count > 0);
  }, [filteredSessions]);

  // Feste 12-Wochen-Konsistenz: nutzt Disziplin-Filter, aber nicht den Header-Zeitraumfilter
  const heatmapDays = useMemo(() => {
    const sessionByDate = {};
    for (const s of sessions || []) {
      if (disciplineFilter.length > 0 && !disciplineFilter.includes(s.discipline)) continue;
      sessionByDate[s.date] = (sessionByDate[s.date] || 0) + 1;
    }

    const compByDate = {};
    if (disciplineFilter.length === 0) {
      for (const h of habits || []) {
        const map = completions?.[h.id] || {};
        for (const [iso, val] of Object.entries(map)) {
          if (Number(val) > 0) {
            compByDate[iso] = (compByDate[iso] || 0) + Number(val);
          }
        }
      }
    }

    const days = [];
    for (let i = 83; i >= 0; i--) {
      const d = addDays(today, -i);
      const iso = toISO(d);
      const count =
        disciplineFilter.length > 0
          ? sessionByDate[iso] || 0
          : Math.max(sessionByDate[iso] || 0, compByDate[iso] || 0);
      days.push({ iso, date: d, count });
    }
    return days;
  }, [sessions, habits, completions, disciplineFilter, today]);

  // Feste 8-Wochen-Ansicht: nutzt Disziplin-Filter, aber nicht den Header-Zeitraumfilter
  const weeklyBars = useMemo(() => {
    const weeks = [];
    const currentMonday = new Date(today);
    currentMonday.setDate(currentMonday.getDate() - ((currentMonday.getDay() + 6) % 7));

    for (let w = 7; w >= 0; w--) {
      const start = addDays(currentMonday, -w * 7);
      const end = addDays(start, 6);
      const startISO = toISO(start);
      const endISO = toISO(end);
      const label = `${start.getDate()}.${start.getMonth() + 1}.`;

      const inWeek = (sessions || []).filter(
        (s) =>
          s.date >= startISO &&
          s.date <= endISO &&
          (disciplineFilter.length === 0 || disciplineFilter.includes(s.discipline))
      );
      const minutes = inWeek.reduce((sum, s) => sum + Number(s.duration || 0), 0);
      const count = inWeek.length;

      weeks.push({ label, minutes, count });
    }

    const maxMinutes = Math.max(...weeks.map((w) => w.minutes), 60);
    const hasAnyMinutes = weeks.some((w) => w.minutes > 0);
    return { weeks, maxMinutes, hasAnyMinutes };
  }, [sessions, disciplineFilter, today]);

  // Only show disciplines that actually have logged sessions in this range
  const activeDisciplineStats = useMemo(() => {
    return DISCIPLINE_LIST.map((d) => {
      const list = filteredSessions.filter((s) => s.discipline === d.key);
      const minutes = list.reduce((sum, s) => sum + Number(s.duration || 0), 0);
      const distance = list.reduce((sum, s) => sum + Number(s.distance || 0), 0);

      let bestPace = null;
      if (d.key === "running") {
        const paces = list
          .filter((s) => Number(s.distance) > 0 && Number(s.duration) > 0)
          .map((s) => Number(s.duration) / Number(s.distance));
        if (paces.length) bestPace = formatPace(1, Math.min(...paces));
      } else if (d.key === "swimming") {
        const paces = list
          .filter((s) => Number(s.distance) > 0 && Number(s.duration) > 0)
          .map((s) => Number(s.duration) / (Number(s.distance) / 100));
        if (paces.length) bestPace = formatSwimPace(100, Math.min(...paces));
      }

      return { ...d, count: list.length, minutes, distance, bestPace };
    }).filter((d) => d.count > 0);
  }, [filteredSessions]);

  const activeSplitLabel = (GYM_SPLITS[gymConfig?.split] || GYM_SPLITS.ppl).shortLabel;

  // Compare latest Testtag per splitDay vs previous Testtag of the same splitDay
  const testComparisons = useMemo(() => {
    if (!testDays || testDays.length === 0) return [];
    const bySplitDay = new Map();
    for (const t of testDays) {
      const key = t.splitDay || t.split_day || "Allgemein";
      if (!bySplitDay.has(key)) bySplitDay.set(key, []);
      bySplitDay.get(key).push(t);
    }

    return Array.from(bySplitDay.entries()).map(([splitDay, list]) => {
      const sorted = [...list].sort((a, b) => (a.date < b.date ? 1 : -1));
      const latest = sorted[0];
      const prev = sorted[1] || null;
      const prevMap = new Map(
        (prev?.results || []).map((r) => [r.name.toLowerCase(), r])
      );

      const rows = (latest.results || []).map((r) => {
        const p = prevMap.get(r.name.toLowerCase());
        const weightDelta =
          p && r.weight != null && p.weight != null
            ? Number((r.weight - p.weight).toFixed(1))
            : null;
        const repsDelta =
          p && r.reps != null && p.reps != null ? r.reps - p.reps : null;
        return { ...r, weightDelta, repsDelta };
      });

      return { splitDay, latestDate: latest.date, prevDate: prev?.date || null, rows };
    });
  }, [testDays]);

  // Chronological per-exercise Testtag progression + plateau/stagnation detection
  const testExerciseSeries = useMemo(() => {
    if (!testDays || testDays.length === 0) return [];
    const chronological = [...testDays].sort((a, b) =>
      a.date > b.date ? 1 : a.date < b.date ? -1 : 0
    );
    const map = new Map();
    for (const t of chronological) {
      for (const r of t.results || []) {
        if (!r?.name) continue;
        const key = r.name.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: r.name.trim(),
            splitDay: t.splitDay || t.split_day || "",
            points: [],
          });
        }
        const entry = map.get(key);
        const hasWeight = r.weight != null && r.weight !== "";
        const val = hasWeight ? Number(r.weight) : Number(r.reps || 0);
        entry.points.push({
          date: t.date,
          weight: hasWeight ? Number(r.weight) : null,
          reps: r.reps != null ? Number(r.reps) : null,
          value: val,
          unit: hasWeight ? "kg" : "Wdh",
        });
      }
    }

    return Array.from(map.values()).map((item) => {
      const pts = item.points;
      const latest = pts[pts.length - 1];
      const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
      const first = pts[0];
      const deltaLast = prev ? Number((latest.value - prev.value).toFixed(1)) : null;
      const deltaTotal =
        pts.length >= 2 ? Number((latest.value - first.value).toFixed(1)) : null;

      // Count how many consecutive latest tests showed no improvement
      let stagnantCount = 0;
      for (let i = pts.length - 1; i > 0; i--) {
        if (pts[i].value <= pts[i - 1].value) stagnantCount += 1;
        else break;
      }

      const status =
        pts.length < 2
          ? "baseline"
          : deltaLast > 0
          ? "improved"
          : "stagnant";

      return {
        ...item,
        latest,
        prev,
        first,
        deltaLast,
        deltaTotal,
        stagnantCount,
        status,
      };
    });
  }, [testDays]);

  const activeTestSeries = useMemo(() => {
    if (!testExerciseSeries.length) return null;
    if (selectedTestExercise) {
      const found = testExerciseSeries.find((e) => e.name === selectedTestExercise);
      if (found) return found;
    }
    return testExerciseSeries[0];
  }, [testExerciseSeries, selectedTestExercise]);

  const bodyWeightStats = useMemo(() => {
    const list = [...(bodyWeights || [])]
      .filter((b) => (!cutoffISO ? true : b.date >= cutoffISO))
      .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0));
    const latest = list[list.length - 1] || null;
    const first = list[0] || null;
    const delta =
      list.length >= 2 ? Number((latest.weight - first.weight).toFixed(1)) : null;
    return {
      list,
      latest,
      delta,
      points: list.map((b) => ({ date: b.date, value: b.weight })),
    };
  }, [bodyWeights, cutoffISO]);

  const latestBodyWeight = useMemo(() => {
    if (!Array.isArray(bodyWeights) || bodyWeights.length === 0) return null;
    const sorted = [...bodyWeights].sort((a, b) =>
      String(a.date || "").localeCompare(String(b.date || ""))
    );
    return sorted[sorted.length - 1]?.weight ?? null;
  }, [bodyWeights]);

  useEffect(() => {
    if (latestBodyWeight != null) {
      setWeightInput(String(latestBodyWeight));
    }
  }, [latestBodyWeight]);

  const volumeStats = useMemo(() => {
    const matching = (sessions || []).filter((s) =>
      disciplineFilter.length === 0
        ? true
        : disciplineFilter.includes(s.discipline)
    );

    const currentMonthKey = `${today.getFullYear()}-${String(
      today.getMonth() + 1
    ).padStart(2, "0")}`;
    const currentYearKey = String(today.getFullYear());

    let minMonthKey = currentMonthKey;
    let minYearKey = currentYearKey;
    for (const s of matching) {
      if (!s?.date || s.date.length < 7) continue;
      const mKey = s.date.slice(0, 7);
      const yKey = s.date.slice(0, 4);
      if (mKey < minMonthKey) minMonthKey = mKey;
      if (yKey < minYearKey) minYearKey = yKey;
    }

    const periodSessions = matching.filter((s) => {
      if (!s?.date) return false;
      if (volumeScope === "month") return s.date.startsWith(volumeMonth);
      if (volumeScope === "year") return s.date.startsWith(volumeYear);
      return true;
    });

    const exMap = new Map();
    let totalMinutes = 0;
    let runKm = 0;
    let swimM = 0;

    for (const s of periodSessions) {
      totalMinutes += Number(s.duration || 0);
      if (s.discipline === "running") runKm += Number(s.distance || 0);
      if (s.discipline === "swimming") swimM += Number(s.distance || 0);

      for (const ex of s.exercises || []) {
        if (!ex?.name) continue;
        const key = ex.name.trim().toLowerCase();
        if (!exMap.has(key)) {
          exMap.set(key, {
            name: ex.name.trim(),
            totalReps: 0,
            totalWeightKg: 0,
            sessionsCount: 0,
            bestSessionReps: 0,
          });
        }
        const entry = exMap.get(key);
        const list =
          Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;

        let sessionReps = 0;
        let sessionWeightKg = 0;

        if (list) {
          for (const st of list) {
            const r = Number(st.reps || 0);
            const w = Number(st.weight || 0);
            sessionReps += r;
            if (w > 0 && r > 0) sessionWeightKg += w * r;
          }
        } else {
          const sets = Number(ex.sets || 0);
          const reps = Number(ex.reps || 0);
          sessionReps = sets > 0 && reps > 0 ? sets * reps : reps;
          const w = Number(ex.weight || 0);
          if (w > 0 && sessionReps > 0) sessionWeightKg += w * sessionReps;
        }

        entry.totalReps += sessionReps;
        entry.totalWeightKg += sessionWeightKg;
        entry.sessionsCount += 1;
        if (sessionReps > entry.bestSessionReps) {
          entry.bestSessionReps = sessionReps;
        }
      }
    }

    const exercises = Array.from(exMap.values()).sort(
      (a, b) => b.totalReps - a.totalReps || b.totalWeightKg - a.totalWeightKg
    );
    const totalRepsAll = exercises.reduce((sum, e) => sum + e.totalReps, 0);
    const totalWeightKgAll = exercises.reduce(
      (sum, e) => sum + e.totalWeightKg,
      0
    );

    const [yStr, mStr] = volumeMonth.split("-");
    const monthLabel = new Intl.DateTimeFormat("de-DE", {
      month: "long",
      year: "numeric",
    }).format(new Date(Number(yStr), Number(mStr) - 1, 1));

    return {
      sessionsCount: periodSessions.length,
      totalMinutes,
      runKm,
      swimM,
      exercises,
      totalRepsAll,
      totalWeightKgAll,
      monthLabel,
      canPrevMonth: volumeMonth > minMonthKey,
      canNextMonth: volumeMonth < currentMonthKey,
      canPrevYear: volumeYear > minYearKey,
      canNextYear: volumeYear < currentYearKey,
    };
  }, [sessions, disciplineFilter, today, volumeScope, volumeMonth, volumeYear]);

  const shiftVolumeMonth = (delta) => {
    const [y, m] = volumeMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setVolumeMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
  };

  const shiftVolumeYear = (delta) => {
    setVolumeYear((prev) => String(Number(prev) + delta));
  };

  return (
    <div
      className={`min-h-screen ${
        activeSession
          ? "pb-[calc(10.5rem+env(safe-area-inset-bottom))]"
          : "pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {/* Background is rendered persistently in App.jsx */}

      <main className="max-w-3xl mx-auto px-4 pt-[max(0.75rem,env(safe-area-inset-top))] space-y-5">
        <header
          ref={disciplineDropdownRef}
          className="sticky top-[max(0.5rem,env(safe-area-inset-top))] z-30 rounded-2xl px-3.5 py-2.5 backdrop-blur-2xl bg-white/60 dark:bg-neutral-900/55 border border-white/50 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/30 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              Fortschritt
            </h1>

            <button
              type="button"
              onClick={() => setShowDisciplineMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 dark:bg-neutral-900/80 border border-slate-200/80 dark:border-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-200 active:scale-95 transition-all max-w-[60%]"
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

        {/* Clean 1-row Segmented Control for Time Range */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/60 dark:bg-neutral-900/90 border border-slate-200/70 dark:border-neutral-800">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRangeKey(r.key)}
              className={`py-1.5 rounded-xl text-xs font-semibold transition-all ${
                rangeKey === r.key
                  ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25"
                  : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        </header>

        {/* Core KPIs (alle klickbar mit Detail-Dialog) */}
        <section className="grid grid-cols-2 gap-3">
          <Card
            isPressable
            onPress={() => setActiveKpiModal("streak")}
            className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all"
          >
            <CardBody className="p-3.5 flex flex-row items-center gap-3 text-left">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
                <Flame size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 truncate">
                  Aktiv-Streak
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                  {trainingStreak.weeks > 0
                    ? `${trainingStreak.weeks} Wo.`
                    : `${trainingStreak.days} Tage`}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                  {trainingStreak.weeks > 0 ? "Wochen aktiv" : "Tage in Folge"}
                </div>
              </div>
            </CardBody>
          </Card>

          <Card
            isPressable
            onPress={() => setActiveKpiModal("sessions")}
            className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all"
          >
            <CardBody className="p-3.5 flex flex-row items-center gap-3 text-left">
              <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-500 shrink-0">
                <Activity size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 truncate">
                  Einheiten
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                  {kpis.totalSessions}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                  Ø {insights.avgSessionsPerWeek} / Woche
                </div>
              </div>
            </CardBody>
          </Card>

          {kpis.totalMinutes > 0 && (
            <Card
              isPressable
              onPress={() => setActiveKpiModal("time")}
              className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all"
            >
              <CardBody className="p-3.5 flex flex-row items-center gap-3 text-left">
                <div className="p-2 rounded-xl bg-violet-500/15 text-violet-500 shrink-0">
                  <Clock size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 truncate">
                    Trainingszeit
                  </div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                    {kpis.totalMinutes >= 60
                      ? `${(kpis.totalMinutes / 60).toFixed(1)} h`
                      : `${kpis.totalMinutes} min`}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                    Ø {insights.avgMinutesPerWeek} min / Wo.
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {(kpis.runKm > 0 || kpis.swimM > 0) && (
            <Card
              isPressable
              onPress={() => setActiveKpiModal("distance")}
              className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all"
            >
              <CardBody className="p-3.5 flex flex-row items-center gap-3 text-left">
                <div className="p-2 rounded-xl bg-sky-500/15 text-sky-500 shrink-0">
                  <Route size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 truncate">
                    {kpis.runKm > 0 ? "Laufdistanz" : "Schwimmdistanz"}
                  </div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                    {kpis.runKm > 0 ? `${kpis.runKm.toFixed(1)} km` : `${kpis.swimM} m`}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                    {kpis.runKm > 0 && kpis.swimM > 0
                      ? `+ ${kpis.swimM} m Schwimmen`
                      : `Im Zeitraum ${overallTrend.rangeLabel}`}
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {/* Letzter Lauf: kompakt im KPI-Raster, öffnet bei Klick im Dialog */}
          {lastRunComparison && (
            <Card
              isPressable
              onPress={() => setShowLastRunDetail(true)}
              className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all"
            >
              <CardBody className="p-3.5">
                <div className="flex flex-row items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 shrink-0">
                    <Icons.Footprints size={18} />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 truncate">
                      Letzter Lauf
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums truncate">
                      {lastRunComparison.latest.paceStr ||
                        `${lastRunComparison.latest.km} km`}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        lastRunComparison.deltaSec !== null &&
                        lastRunComparison.deltaSec < 0
                          ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                          : lastRunComparison.deltaSec !== null &&
                            lastRunComparison.deltaSec > 0
                          ? "text-rose-500 font-semibold"
                          : "text-slate-500 dark:text-neutral-400"
                      }`}
                    >
                      {lastRunComparison.deltaSec !== null
                        ? lastRunComparison.deltaSec < 0
                          ? `↑ ${Math.abs(lastRunComparison.deltaSec)}s/km schneller`
                          : lastRunComparison.deltaSec > 0
                          ? `↓ +${lastRunComparison.deltaSec}s/km`
                          : "→ Gleiche Pace"
                        : `${lastRunComparison.latest.km} km · ${
                            lastRunComparison.latest.environment === "treadmill"
                              ? "Laufband"
                              : "Outdoor"
                          }`}
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          <Card
            isPressable
            onPress={() => setActiveKpiModal("volume")}
            className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 transition-all"
          >
            <CardBody className="p-3.5 flex flex-row items-center gap-3 text-left">
              <div className="p-2 rounded-xl bg-fuchsia-500/15 text-fuchsia-500 shrink-0">
                <Icons.Layers size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 truncate">
                  Gesamt-Volumen
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight mt-0.5 tabular-nums truncate">
                  {volumeStats.totalRepsAll > 0
                    ? `${volumeStats.totalRepsAll.toLocaleString("de-DE")} Wdh.`
                    : volumeStats.totalWeightKgAll > 0
                    ? `${Math.round(volumeStats.totalWeightKgAll).toLocaleString("de-DE")} kg`
                    : `${volumeStats.sessionsCount} Einh.`}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400 truncate capitalize">
                  {volumeStats.exercises[0]
                    ? `${volumeStats.exercises[0].name}: ${volumeStats.exercises[0].totalReps.toLocaleString("de-DE")}`
                    : volumeScope === "month"
                    ? volumeStats.monthLabel
                    : volumeScope === "year"
                    ? volumeYear
                    : "Alle Zeiten"}
                </div>
              </div>
            </CardBody>
          </Card>
        </section>

        {/* Thema 1: Verlauf & Leistung (horizontal scrollbar) */}
        <CarouselSection title="Verlauf & Leistung">
            {/* Gesamt-Verlauf (letzte 8 Wochen: Einheiten & Minuten) */}
            {overallTrend.weeks.some((w) => w.count > 0) && (
              <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
            <CardBody className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity size={15} className="text-indigo-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Gesamt-Verlauf ({overallTrend.rangeLabel})
                  </h2>
                </div>
                {overallTrend.hasMinutes && (
                  <div className="flex gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-neutral-800 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setOverallMetric("count")}
                      className={`px-2 py-0.5 rounded-md transition-all ${
                        overallMetric === "count"
                          ? "bg-indigo-500 text-white"
                          : "text-slate-500 dark:text-neutral-400"
                      }`}
                    >
                      Einheiten
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverallMetric("minutes")}
                      className={`px-2 py-0.5 rounded-md transition-all ${
                        overallMetric === "minutes"
                          ? "bg-indigo-500 text-white"
                          : "text-slate-500 dark:text-neutral-400"
                      }`}
                    >
                      Minuten
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <span className="text-slate-500 dark:text-neutral-400">
                  Gesamt ({overallTrend.rangeLabel}):{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {overallTrend.totalCount} Einh.
                  </strong>
                  {overallTrend.hasMinutes
                    ? ` (${overallTrend.totalMin} min)`
                    : ""}
                </span>
                {overallTrend.trendStatus === "up" && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    ↑{" "}
                    {overallMetric === "minutes" && overallTrend.hasMinutes
                      ? `+${overallTrend.deltaMin} min`
                      : `+${overallTrend.deltaCount} Einh.`}{" "}
                    vs. {overallTrend.periodLabels.earlier}
                  </span>
                )}
                {overallTrend.trendStatus === "down" && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                    ↓{" "}
                    {overallMetric === "minutes" && overallTrend.hasMinutes
                      ? `${overallTrend.deltaMin} min`
                      : `${overallTrend.deltaCount} Einh.`}{" "}
                    vs. {overallTrend.periodLabels.earlier}
                  </span>
                )}
                {overallTrend.trendStatus === "flat" && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    → Konstant
                  </span>
                )}
              </div>

              <div className="pt-1">
                <ProgressionChart
                  points={overallTrend.points}
                  gradId="overallAreaGrad"
                  trendStatus={overallTrend.trendStatus}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2.5 border-t border-slate-200/60 dark:border-neutral-800/80 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                    {overallTrend.periodLabels.earlier}
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {overallTrend.prevCount} Einh.{overallTrend.hasMinutes ? ` · ${overallTrend.prevMin}m` : ""}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                    {overallTrend.periodLabels.recent}
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {overallTrend.lastCount} Einh.{overallTrend.hasMinutes ? ` · ${overallTrend.lastMin}m` : ""}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Einzelne Splits Verlauf (Gym) */}
        {splitStats.length > 0 && (
          <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
            <CardBody className="p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icons.Dumbbell size={15} className="text-indigo-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Splits · Volumen-Verlauf
                  </h2>
                </div>
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  {splitStats.length} Split-Tag{splitStats.length === 1 ? "" : "e"}
                </span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {splitStats.map((sp) => {
                  const active = activeSplitDetail?.focus === sp.focus;
                  return (
                    <button
                      key={sp.focus}
                      type="button"
                      onClick={() => setSelectedSplitFocus(sp.focus)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 flex items-center gap-1.5 ${
                        active
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm"
                          : "bg-slate-50 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      <span>{sp.focus}</span>
                      <span className={active ? "text-white/80" : "text-slate-400"}>
                        {sp.count}x
                      </span>
                      {sp.trendStatus === "up" && (
                        <span className={active ? "text-emerald-200 font-bold" : "text-emerald-500 font-bold"}>
                          +{sp.deltaTotal}
                        </span>
                      )}
                      {sp.trendStatus === "down" && (
                        <span className={active ? "text-rose-200 font-bold" : "text-rose-500 font-bold"}>
                          {sp.deltaTotal}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {activeSplitDetail && (
                <div className="pt-2.5 border-t border-slate-200/60 dark:border-neutral-800/80 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div>
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {activeSplitDetail.focus}
                      </span>
                      <span className="text-slate-500 dark:text-neutral-400 ml-2">
                        {activeSplitDetail.count}x
                        {activeSplitDetail.avgDur > 0 ? ` · Ø ${activeSplitDetail.avgDur} min` : ""}
                      </span>
                    </div>
                    {activeSplitDetail.trendStatus === "up" && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        ↑ +{activeSplitDetail.deltaTotal} {activeSplitDetail.unit}
                      </span>
                    )}
                    {activeSplitDetail.trendStatus === "down" && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                        ↓ {activeSplitDetail.deltaTotal} {activeSplitDetail.unit}
                      </span>
                    )}
                    {activeSplitDetail.trendStatus === "flat" && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        → Gleichgeblieben
                      </span>
                    )}
                  </div>

                  <ProgressionChart
                    points={activeSplitDetail.points}
                    gradId="splitAreaGrad"
                    trendStatus={activeSplitDetail.trendStatus}
                    emptyText={`Ab 2 ${activeSplitDetail.focus}-Einheiten erscheint hier der Verlaufs-Graph (${activeSplitDetail.unit}).`}
                  />
                </div>
              )}
            </CardBody>
          </Card>
        )}

        {/* Laufen Verlauf (mehr km, länger, schneller) */}
        {runningStats && (
          <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-sky-500/25 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
            <CardBody className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icons.Footprints size={15} className="text-sky-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Laufen · Entwicklung
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-neutral-800 text-[10px] font-semibold">
                    {[
                      { key: "all", label: "Alle" },
                      { key: "outdoor", label: "Out" },
                      { key: "treadmill", label: "Band" },
                    ].map((env) => (
                      <button
                        key={env.key}
                        type="button"
                        onClick={() => setRunEnvFilter(env.key)}
                        className={`px-1.5 py-0.5 rounded-md transition-all ${
                          runEnvFilter === env.key
                            ? "bg-white dark:bg-neutral-900 text-slate-900 dark:text-white shadow-sm"
                            : "text-slate-500 dark:text-neutral-400"
                        }`}
                      >
                        {env.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-neutral-800 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setRunMetric("distance")}
                    className={`px-2 py-0.5 rounded-md transition-all ${
                      runMetric === "distance"
                        ? "bg-sky-500 text-white"
                        : "text-slate-500 dark:text-neutral-400"
                    }`}
                  >
                    km
                  </button>
                  <button
                    type="button"
                    onClick={() => setRunMetric("duration")}
                    className={`px-2 py-0.5 rounded-md transition-all ${
                      runMetric === "duration"
                        ? "bg-sky-500 text-white"
                        : "text-slate-500 dark:text-neutral-400"
                    }`}
                  >
                    Zeit
                  </button>
                  {runningStats.hasPace && (
                    <button
                      type="button"
                      onClick={() => setRunMetric("pace")}
                      className={`px-2 py-0.5 rounded-md transition-all ${
                        runMetric === "pace"
                          ? "bg-sky-500 text-white"
                          : "text-slate-500 dark:text-neutral-400"
                      }`}
                    >
                      Pace
                    </button>
                  )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <div className="text-slate-500 dark:text-neutral-400 flex flex-wrap gap-x-3">
                  <span>
                    <strong className="text-slate-900 dark:text-white">{runningStats.count}x</strong>
                  </span>
                  {runningStats.bestKm > 0 && <span>Max: {runningStats.bestKm} km</span>}
                  {runningStats.bestMin > 0 && <span>Max: {runningStats.bestMin} min</span>}
                  {runningStats.bestPaceStr && <span>Best: {runningStats.bestPaceStr}</span>}
                </div>

                {runMetric === "distance" && runningStats.deltaKm !== null && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      runningStats.deltaKm > 0
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : runningStats.deltaKm < 0
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {runningStats.deltaKm > 0 ? `↑ +${runningStats.deltaKm} km` : runningStats.deltaKm < 0 ? `↓ ${runningStats.deltaKm} km` : "→ Gleich"}
                  </span>
                )}
                {runMetric === "duration" && runningStats.deltaMin !== null && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      runningStats.deltaMin > 0
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : runningStats.deltaMin < 0
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {runningStats.deltaMin > 0 ? `↑ +${runningStats.deltaMin} min` : runningStats.deltaMin < 0 ? `↓ ${runningStats.deltaMin} min` : "→ Gleich"}
                  </span>
                )}
                {runMetric === "pace" && runningStats.deltaPaceSec !== null && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      runningStats.deltaPaceSec < 0
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : runningStats.deltaPaceSec > 0
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {runningStats.deltaPaceSec < 0
                      ? `↑ ${Math.abs(runningStats.deltaPaceSec)}s/km schneller`
                      : runningStats.deltaPaceSec > 0
                      ? `↓ +${runningStats.deltaPaceSec}s/km`
                      : "→ Gleich"}
                  </span>
                )}
              </div>

              <div className="pt-1">
                <ProgressionChart
                  points={runningStats.points}
                  gradId="runAreaGrad"
                  trendStatus={runningStats.trendStatus}
                  formatVal={(v) =>
                    runMetric === "pace"
                      ? `${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, "0")}`
                      : v
                  }
                  emptyText={`Ab 2 Läufen mit ${runningStats.unit} erscheint hier der Verlaufs-Graph.`}
                />
              </div>
            </CardBody>
          </Card>
        )}

        {/* Übungen (eigene durchscrollbare Zeile) & Kraft-Verlauf ohne Box-in-Box */}
        {exerciseStats.length > 0 && (
          <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
            <CardBody className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp size={15} className="text-violet-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Kraft & Verlauf
                  </h2>
                </div>
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  {exerciseStats.length} Übungen
                </span>
              </div>

              {/* Eigene Zeile zum Durchscrollen der Übungen */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {exerciseStats.slice(0, 16).map((ex) => {
                  const active = activeExerciseDetail?.name === ex.name;
                  return (
                    <button
                      key={ex.name}
                      type="button"
                      onClick={() => setSelectedExercise(ex.name)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 flex items-center gap-1.5 ${
                        active
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm"
                          : "bg-slate-50 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      <span>{ex.name}</span>
                      {ex.maxWeight !== null && (
                        <span
                          className={
                            active
                              ? "text-white/80"
                              : "text-slate-400 dark:text-neutral-500"
                          }
                        >
                          {ex.maxWeight}kg
                        </span>
                      )}
                      {ex.trendStatus === "up" && (
                        <span
                          className={
                            active
                              ? "text-emerald-200 font-bold"
                              : "text-emerald-500 font-bold"
                          }
                        >
                          +{ex.deltaTotal}
                        </span>
                      )}
                      {ex.trendStatus === "down" && (
                        <span
                          className={
                            active
                              ? "text-rose-200 font-bold"
                              : "text-rose-500 font-bold"
                          }
                        >
                          {ex.deltaTotal}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {activeExerciseDetail && (
                <div className="pt-2.5 border-t border-slate-200/60 dark:border-neutral-800/80 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">
                        {activeExerciseDetail.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                        {activeExerciseDetail.sessionsCount}{" "}
                        {activeExerciseDetail.sessionsCount === 1 ? "Einheit" : "Einheiten"}
                        {" · Ø "}
                        {activeExerciseDetail.avgRepsPerWeek} Wdh/Woche
                        {activeExerciseDetail.est1RM
                          ? ` · Max-Kraft ~${activeExerciseDetail.est1RM} kg`
                          : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {activeExerciseDetail.maxWeight !== null && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                          Max: {activeExerciseDetail.maxWeight} kg
                        </span>
                      )}
                      {activeExerciseDetail.trendStatus === "up" && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          ↑ +{activeExerciseDetail.deltaTotal} {activeExerciseDetail.latest?.unit}
                        </span>
                      )}
                      {activeExerciseDetail.trendStatus === "down" && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                          ↓ {activeExerciseDetail.deltaTotal} {activeExerciseDetail.latest?.unit}
                        </span>
                      )}
                      {activeExerciseDetail.trendStatus === "flat" && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          → Gleichgeblieben
                        </span>
                      )}
                    </div>
                  </div>

                  {/* SVG Progression Chart */}
                  <ProgressionChart
                    points={activeExerciseDetail.points}
                    gradId="exAreaGrad"
                    trendStatus={activeExerciseDetail.trendStatus}
                    emptyText={`Ab 2 geloggten Einheiten erscheint hier der Verlaufs-Graph (${activeExerciseDetail.latest?.unit || "kg"}).`}
                  />

                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {activeExerciseDetail.history.slice(0, 6).map((h, i) => (
                      <div
                        key={`${h.date}-${i}`}
                        className="shrink-0 rounded-lg px-2.5 py-1.5 bg-slate-100/80 dark:bg-neutral-800/70 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400">{h.date}</span>
                          {h.maxWeight !== null && (
                            <span className="text-[10px] font-bold text-indigo-500">
                              {h.maxWeight}kg
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-slate-800 dark:text-neutral-100 text-[11px] mt-0.5">
                          {h.summary}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        )}

            {/* Freies Training · Ø pro Woche */}
            {freeExerciseStats.length > 0 && (
              <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-rose-500/25 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
                <CardBody className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icons.Zap size={15} className="text-rose-500" />
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Freies Training · Ø pro Woche
                      </h2>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      {freeExerciseStats.length} Übungen
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200/60 dark:divide-neutral-800/80 max-h-60 overflow-y-auto pr-0.5">
                    {freeExerciseStats.map((ex) => (
                      <div
                        key={ex.name}
                        className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {ex.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                            {ex.totalReps} gesamt · {ex.sessionsCount}x · Best: {ex.bestSessionReps}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold text-rose-500 dark:text-rose-400">
                            Ø {ex.avgPerWeek} / Wo.
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            )}

            {/* Körpergewicht (eigene Kachel mit Verlauf) */}
          </CarouselSection>

        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400 px-1">
            Körpergewicht
          </h2>
          <Card className="w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
            <CardBody className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Scale size={15} className="text-teal-500 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    Gewichtsverlauf
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {bodyWeightStats.latest && (
                    <>
                      <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {bodyWeightStats.latest.weight} kg
                      </span>
                      {bodyWeightStats.delta !== null && bodyWeightStats.delta !== 0 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 tabular-nums">
                          {bodyWeightStats.delta > 0
                            ? `+${bodyWeightStats.delta}`
                            : bodyWeightStats.delta}{" "}
                          kg
                        </span>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowWeightEntry((v) => !v)}
                    aria-label="Neuer Gewichtseintrag"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      showWeightEntry
                        ? "bg-teal-500 text-white shadow-sm"
                        : "bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-200 hover:bg-slate-200/80 dark:hover:bg-neutral-700"
                    }`}
                  >
                    <Icons.Plus
                      size={12}
                      className={`transition-transform ${
                        showWeightEntry ? "rotate-45" : ""
                      }`}
                    />
                    <span>Eintrag</span>
                  </button>
                </div>
              </div>

              {showWeightEntry && (
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    autoFocus
                    placeholder={
                      bodyWeightStats.latest
                        ? `Aktuell ${bodyWeightStats.latest.weight} kg`
                        : "z. B. 78.5 kg"
                    }
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && String(weightInput).trim()) {
                        logBodyWeight(weightInput, weightDate || todayISO);
                        toast.success(`Gewicht gespeichert: ${weightInput} kg`);
                        setShowWeightEntry(false);
                      }
                    }}
                    className="flex-1 min-w-0 w-full h-9 px-3 rounded-xl bg-slate-100 dark:bg-neutral-800 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  />
                  <input
                    type="date"
                    value={weightDate}
                    max={todayISO}
                    onChange={(e) => setWeightDate(e.target.value)}
                    aria-label="Datum"
                    className="h-9 px-2 rounded-xl bg-slate-100 dark:bg-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 shrink-0"
                  />
                  <Button
                    size="sm"
                    radius="lg"
                    className="h-9 px-3.5 bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-semibold text-xs shrink-0"
                    onPress={() => {
                      if (!String(weightInput).trim()) return;
                      logBodyWeight(weightInput, weightDate || todayISO);
                      toast.success(`Gewicht gespeichert: ${weightInput} kg`);
                      setShowWeightEntry(false);
                    }}
                  >
                    Speichern
                  </Button>
                </div>
              )}

              <div className="pt-1">
                <ProgressionChart
                  points={bodyWeightStats.points}
                  gradId="bodyWeightAreaGrad"
                  trendStatus="flat"
                  emptyText="Ab 2 Gewichtseinträgen erscheint hier dein Verlaufs-Graph."
                />
              </div>
            </CardBody>
          </Card>
        </section>

        {/* Thema 2: Konsistenz & Übersicht (horizontal scrollbar) */}
        <CarouselSection title="Konsistenz & Übersicht">
          {/* 12-Week Consistency Heatmap */}
          <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Konsistenz (12 Wochen)
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                84 Tage
              </span>
            </div>
            <div className="grid grid-cols-12 gap-1.5">
              {heatmapDays.map((d) => {
                const lvl =
                  d.count === 0
                    ? "bg-slate-200/70 dark:bg-neutral-800"
                    : d.count === 1
                    ? "bg-indigo-500/45"
                    : d.count === 2
                    ? "bg-indigo-500/80 shadow-[0_0_6px_rgba(99,102,241,0.35)]"
                    : "bg-gradient-to-br from-indigo-400 to-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.5)]";
                return (
                  <div
                    key={d.iso}
                    title={`${d.iso}: ${d.count} Einheit(en)`}
                    className={`aspect-square rounded-md ${lvl} transition-colors`}
                  />
                );
              })}
            </div>
          </CardBody>
        </Card>

        {/* 8-Week Volume Chart (only if minutes logged) */}
        {weeklyBars.hasAnyMinutes && (
          <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
            <CardBody className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Wochenvolumen (Minuten)
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                  8 Wochen
                </span>
              </div>
              <div className="h-36 flex items-end justify-between gap-2 pt-4">
                {weeklyBars.weeks.map((w) => {
                  const pct = Math.max(
                    6,
                    Math.round((w.minutes / weeklyBars.maxMinutes) * 100)
                  );
                  return (
                    <div
                      key={w.label}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <span className="text-[10px] font-medium text-slate-500 dark:text-neutral-400">
                        {w.minutes > 0 ? w.minutes : ""}
                      </span>
                      <div className="w-full max-w-[32px] h-24 flex items-end">
                        <div
                          style={{ height: `${w.minutes > 0 ? pct : 6}%` }}
                          className={`w-full rounded-t-lg transition-all ${
                            w.minutes > 0
                              ? "bg-gradient-to-t from-indigo-600 via-violet-500 to-cyan-400 shadow-[0_0_10px_rgba(99,102,241,0.3)]"
                              : "bg-slate-200 dark:bg-neutral-800"
                          }`}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-neutral-400">
                        {w.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>
        )}

          {/* Verteilung */}
          {distribution.length > 0 && (
            <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
              <CardBody className="p-4 flex flex-col justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Verteilung
                </h2>
                <div className="space-y-3">
                  <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-neutral-800">
                    {distribution.map((d) => (
                      <div
                        key={d.key}
                        style={{ width: `${d.pct}%` }}
                        className={`${d.dotClass} h-full`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
                    {distribution.map((d) => (
                      <div
                        key={d.key}
                        className="flex items-center justify-between text-xs py-0.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${d.dotClass}`} />
                          <span className="text-slate-700 dark:text-neutral-200 font-medium truncate">
                            {d.label}
                          </span>
                        </div>
                        <span className="text-slate-500 dark:text-neutral-400 font-semibold shrink-0">
                          {d.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {/* Durchschnitte & Ziele */}
          {(insights.hasGym || exerciseStats.length > 0) && (
            <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
              <CardBody className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={15} className="text-indigo-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Durchschnitte & Ziele
                  </h2>
                </div>
                <div className="divide-y divide-slate-200/60 dark:divide-neutral-800/80 text-xs">
                  {insights.hasGym && (
                    <div className="py-2 first:pt-0 last:pb-0">
                      <div className="text-slate-500 dark:text-neutral-400">
                        Gym Split ({activeSplitLabel})
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        Ø {insights.avgGymPerWeek} / {insights.gymTarget} Tage pro Woche ({insights.gymCompliancePct}%)
                      </div>
                      {detailedStreaks?.gymGoalWeeks > 0 && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5 font-semibold">
                          Ziel-Streak: {detailedStreaks.gymGoalWeeks} Wo. am Stück
                        </div>
                      )}
                    </div>
                  )}
                  {exerciseStats.slice(0, 2).map((ex) => (
                    <div
                      key={ex.name}
                      className="py-2 first:pt-0 last:pb-0"
                    >
                      <div className="text-slate-500 dark:text-neutral-400">{ex.name}</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        Ø {ex.avgRepsPerWeek} Wdh / Woche
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </CarouselSection>

        {/* Thema 3: Benchmarks & Disziplinen (horizontal scrollbar) */}
        {(testComparisons.length > 0 || activeDisciplineStats.length > 0 || (GYM_SPLITS[gymConfig?.split]?.days || []).length > 0) && (
          <CarouselSection title="Benchmarks & Disziplinen">
            {(testComparisons.length > 0 || (GYM_SPLITS[gymConfig?.split]?.days || []).length > 0) && (
              <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-amber-500/30 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
                <CardBody className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Trophy size={15} className="text-amber-500" />
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Testtag-Fortschritt
                      </h2>
                    </div>
                    <div className="flex gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-neutral-800 text-[10px] font-semibold">
                      {[30, 60, 90].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setTestIntervalDays?.(d)}
                          className={`px-2 py-0.5 rounded-md transition-all ${
                            testIntervalDays === d
                              ? "bg-amber-500 text-white shadow-sm"
                              : "text-slate-500 dark:text-neutral-400"
                          }`}
                        >
                          {d}T
                        </button>
                      ))}
                    </div>
                  </div>
                  {(GYM_SPLITS[gymConfig?.split]?.days || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(GYM_SPLITS[gymConfig?.split]?.days || []).map((day) => {
                        const due = isSplitTestDue?.(todayISO, day);
                        const daysAgo = getDaysSinceLastTestForSplit?.(todayISO, day);
                        return (
                          <span
                            key={day}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                              due
                                ? "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-300"
                                : "bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            <span>{day}</span>
                            <span className="opacity-80">
                              {due
                                ? daysAgo == null
                                  ? "· offen"
                                  : `· fällig (${daysAgo}T)`
                                : `· ✓ (${daysAgo}T)`}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-0.5">
                    {testComparisons.map((tc) => (
                      <div key={tc.splitDay} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-neutral-100">
                            {tc.splitDay}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                            {tc.latestDate}
                            {tc.prevDate ? ` vs. ${tc.prevDate}` : ""}
                          </span>
                        </div>
                        <div className="divide-y divide-slate-200/60 dark:divide-neutral-800/80">
                          {tc.rows.map((r, i) => (
                            <div
                              key={`${r.name}-${i}`}
                              className="py-1.5 flex items-center justify-between text-xs"
                            >
                              <span className="font-semibold text-slate-800 dark:text-neutral-100 truncate">
                                {r.name}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {r.weight != null ? `${r.weight} kg` : ""}
                                  {r.weight != null && r.reps != null ? " × " : ""}
                                  {r.reps != null ? `${r.reps}` : ""}
                                </span>
                                {r.weightDelta !== null && r.weightDelta !== 0 && (
                                  <span
                                    className={`text-[11px] font-bold ${
                                      r.weightDelta > 0 ? "text-emerald-500" : "text-rose-500"
                                    }`}
                                  >
                                    {r.weightDelta > 0 ? `+${r.weightDelta}` : r.weightDelta} kg
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {testExerciseSeries.length > 0 && activeTestSeries && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-neutral-800 space-y-2">
                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                        {testExerciseSeries.map((ex) => {
                          const active = activeTestSeries.name === ex.name;
                          return (
                            <button
                              key={ex.name}
                              type="button"
                              onClick={() => setSelectedTestExercise(ex.name)}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all shrink-0 flex items-center gap-1 ${
                                active
                                  ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm"
                                  : "bg-slate-50 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                              }`}
                            >
                              <span>{ex.name}</span>
                              {ex.status === "improved" && (
                                <span className={active ? "text-emerald-200" : "text-emerald-500"}>
                                  +{ex.deltaLast}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <ProgressionChart
                        points={activeTestSeries.points}
                        gradId="testAreaGradSingle"
                        trendStatus={activeTestSeries.status === "improved" ? "up" : "flat"}
                        emptyText={`1. Messung (${activeTestSeries.points[0]?.date}): ${activeTestSeries.points[0]?.value} ${activeTestSeries.points[0]?.unit}.`}
                      />
                    </div>
                  )}
                </CardBody>
              </Card>
            )}

            {activeDisciplineStats.length > 0 && (
              <Card className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
                <CardBody className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Aktive Disziplinen
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      {activeDisciplineStats.length} aktiv
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 pt-1">
                    {activeDisciplineStats.map((d) => {
                      const DIcon = Icons[d.icon] || Icons.Dumbbell;
                      return (
                        <div
                          key={d.key}
                          className="space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`p-1.5 rounded-xl border ${d.badgeClass}`}>
                                <DIcon size={14} />
                              </span>
                              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                {d.label}
                              </span>
                            </div>
                            <Chip size="sm" variant="flat">
                              {d.count}x
                            </Chip>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-neutral-400 flex flex-wrap gap-x-3 gap-y-0.5">
                            {d.minutes > 0 && <span>{d.minutes} min</span>}
                            {(detailedStreaks?.disciplines?.[d.key] || 0) > 0 && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                                <Flame size={12} /> {detailedStreaks.disciplines[d.key]} Wo. Streak
                              </span>
                            )}
                            {(d.key === "running" || d.key === "bike") && d.distance > 0 && (
                              <span>{d.distance.toFixed(1)} km</span>
                            )}
                            {d.key === "swimming" && d.distance > 0 && (
                              <span>{d.distance} m</span>
                            )}
                            {d.bestPace && (
                              <span className="text-indigo-500 dark:text-indigo-400 font-semibold flex items-center gap-1">
                                <Trophy size={12} /> {d.bestPace}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardBody>
              </Card>
            )}
          </CarouselSection>
        )}

        {/* Alle Persönlichen Rekorde (PRs) als wischbare Disziplin-Kacheln */}
        {allPRsByDiscipline.length > 0 && (
          <CarouselSection title="Persönliche Rekorde (PRs)">
            {allPRsByDiscipline.map((grp) => {
              const dm = getDisciplineMeta(grp.key);
              const DIcon = Icons[dm.icon] || Icons.Dumbbell;
              return (
                <Card
                  key={grp.key}
                  className="snap-center shrink-0 w-full backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 overflow-hidden"
                >
                  <CardBody className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`p-2 rounded-xl border shrink-0 ${dm.badgeClass}`}>
                          <DIcon size={16} />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {dm.label}
                          </h2>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                            {grp.items.length}{" "}
                            {grp.items.length === 1 ? "Bestwert" : "Bestwerte"}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[11px] font-bold shrink-0">
                        <Trophy size={12} />
                        <span>PRs</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {grp.items.map((item) => (
                        <div
                          key={`${grp.key}-${item.name}`}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-100/70 dark:bg-neutral-800/55 border border-slate-200/50 dark:border-neutral-700/40"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                              <Trophy size={11} />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 dark:text-neutral-100 truncate">
                                {item.name}
                              </div>
                              <div className="text-[10px] text-slate-400 dark:text-neutral-500 tabular-nums">
                                {item.date}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 px-2 py-0.5 rounded-lg bg-white/85 dark:bg-neutral-900/75 border border-slate-200/60 dark:border-neutral-700/60 text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                            {item.valueStr}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </CarouselSection>
        )}

        {/* Beendete Challenges als geclusterte Badges */}
        {challengeBadges.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Challenge-Badges
              </h2>
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {challengeBadges.reduce((acc, c) => acc + c.wonCount, 0)} geschafft
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {challengeBadges.map((b) => {
                const won = b.wonCount > 0;
                return (
                  <Card
                    key={`badge-${b.key}`}
                    className={`relative backdrop-blur-xl shadow-lg transition-all ${
                      won
                        ? "bg-gradient-to-br from-amber-500/15 via-white/70 to-orange-500/10 dark:from-amber-500/15 dark:via-neutral-900/70 dark:to-orange-500/10 border border-amber-500/35 shadow-amber-500/10"
                        : "bg-white/55 dark:bg-neutral-900/45 border border-slate-200/70 dark:border-neutral-800 shadow-slate-900/5 opacity-80"
                    }`}
                  >
                    <CardBody className="p-3.5 flex flex-col items-center text-center gap-2">
                      {b.wonCount > 1 && (
                        <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white shadow-sm tabular-nums">
                          {b.wonCount}×
                        </span>
                      )}

                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${
                          won
                            ? "bg-gradient-to-br from-amber-400 via-orange-500 to-amber-500 text-white border-amber-300/60 shadow-md shadow-amber-500/30"
                            : "bg-slate-200/70 dark:bg-neutral-800 text-slate-400 dark:text-neutral-500 border-slate-300/50 dark:border-neutral-700"
                        }`}
                      >
                        {won ? <Icons.Award size={22} /> : <Icons.Target size={20} />}
                      </div>

                      <div className="min-w-0 w-full">
                        <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {b.title}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-neutral-400 tabular-nums mt-1">
                          {b.mode === "daily"
                            ? `${b.bestCurrent}/${b.targetCount} Tage`
                            : `${b.bestCurrent}/${b.target} ${b.uLabel}`}
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          won
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-slate-200/80 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400"
                        }`}
                      >
                        {b.wonCount > 1
                          ? `${b.wonCount}× freigeschaltet`
                          : won
                          ? "Geschafft"
                          : "Beendet"}
                      </span>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

      </main>

      {/* BottomNav is rendered persistently in App.jsx */}

      <HabitIntensityModal
        isOpen={showQuickLog}
        habit={null}
        onClose={() => setShowQuickLog(false)}
      />

      <TestDayModal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
      />

      <Modal
        isOpen={showLastRunDetail && !!lastRunComparison}
        onOpenChange={(open) => setShowLastRunDetail(open)}
        placement="bottom-center"
        backdrop="blur"
        scrollBehavior="inside"
        className="max-w-full sm:max-w-lg m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh]">
          {(closeModal) =>
            lastRunComparison && (
              <>
                <SheetHandle onClose={closeModal} />
                <ModalHeader className="flex items-center justify-between gap-3 px-4 pt-2 pb-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                      <Icons.Footprints size={18} />
                    </div>
                    <div>
                      <div className="text-base font-bold text-slate-900 dark:text-white">
                        Letzter Lauf
                      </div>
                      <div className="text-xs font-normal text-slate-500 dark:text-neutral-400">
                        {lastRunComparison.latest.date} ·{" "}
                        {lastRunComparison.latest.environment === "treadmill"
                          ? "Laufband"
                          : "Outdoor"}
                      </div>
                    </div>
                  </div>
                </ModalHeader>

                <ModalBody className="space-y-3 px-4 pt-1">
                  {lastRunComparison.similar ? (
                    <>
                      {/* Side-by-Side Vergleich: Ähnlicher Lauf vs. Letzter Lauf */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                            Ähnlicher Lauf
                          </div>
                          <div className="text-lg font-extrabold text-slate-800 dark:text-neutral-100 tabular-nums mt-0.5">
                            {lastRunComparison.similar.paceStr}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums mt-0.5">
                            {lastRunComparison.similar.km} km · {lastRunComparison.similar.min} min
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                            {lastRunComparison.similar.date}
                            {!lastRunComparison.sameEnv
                              ? ` · ${
                                  lastRunComparison.similar.environment === "treadmill"
                                    ? "Laufband"
                                    : "Outdoor"
                                }`
                              : ""}
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            Letzter Lauf
                          </div>
                          <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {lastRunComparison.latest.paceStr || "—"}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-neutral-300 tabular-nums mt-0.5">
                            {lastRunComparison.latest.km} km · {lastRunComparison.latest.min} min
                          </div>
                          {lastRunComparison.deltaSec !== null && (
                            <div
                              className={`text-[10px] font-bold mt-0.5 ${
                                lastRunComparison.deltaSec < 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : lastRunComparison.deltaSec > 0
                                  ? "text-rose-500"
                                  : "text-slate-500 dark:text-neutral-400"
                              }`}
                            >
                              {lastRunComparison.deltaSec < 0
                                ? `↑ ${Math.abs(lastRunComparison.deltaSec)}s/km schneller`
                                : lastRunComparison.deltaSec > 0
                                ? `↓ +${lastRunComparison.deltaSec}s/km`
                                : "→ Gleiche Pace"}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Verlaufs-Graph ähnlicher Läufe */}
                      {lastRunComparison.similarHistory?.length >= 2 && (
                        <div className="p-3.5 rounded-2xl bg-slate-100/70 dark:bg-neutral-800/50 border border-slate-200/60 dark:border-neutral-800 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-600 dark:text-neutral-300">
                              Pace-Verlauf ähnlicher Läufe
                            </span>
                            <span className="text-slate-400 dark:text-neutral-500">
                              höher = schneller
                            </span>
                          </div>
                          <ProgressionChart
                            points={lastRunComparison.similarHistory}
                            gradId="last-run-similar-grad"
                            invertY
                            trendStatus={
                              lastRunComparison.deltaSec < 0
                                ? "up"
                                : lastRunComparison.deltaSec > 0
                                ? "down"
                                : "flat"
                            }
                            formatVal={(_, p) => p.shortPace}
                          />
                        </div>
                      )}

                      {/* Nächstes Ziel */}
                      <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-neutral-300 font-medium">
                          Nächstes Ziel
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          unter {lastRunComparison.targetPaceStr}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            Pace
                          </div>
                          <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                            {lastRunComparison.latest.paceStr || "—"}
                          </div>
                        </div>
                        <div className="text-right text-sm font-bold text-slate-800 dark:text-neutral-100 tabular-nums">
                          {lastRunComparison.latest.km} km · {lastRunComparison.latest.min} min
                        </div>
                      </div>
                      <div className="text-xs text-slate-400 dark:text-neutral-500 px-1">
                        Ab dem 2. Lauf erscheint hier der Vergleich zu einem ähnlichen Lauf.
                      </div>
                    </>
                  )}
                </ModalBody>

                <ModalFooter className="px-4 pb-5">
                  <Button
                    className="w-full font-semibold"
                    variant="flat"
                    onPress={closeModal}
                  >
                    Schließen
                  </Button>
                </ModalFooter>
              </>
            )
          }
        </ModalContent>
      </Modal>

      <Modal
        isOpen={!!activeKpiModal}
        onOpenChange={(open) => {
          if (!open) setActiveKpiModal(null);
        }}
        placement="bottom-center"
        backdrop="blur"
        scrollBehavior="inside"
        className="max-w-full sm:max-w-lg m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh]">
          {(closeModal) => (
            <>
              <SheetHandle onClose={closeModal} />
              <ModalHeader className="flex items-center gap-3 px-4 pt-2 pb-2">
                <div
                  className={`p-2 rounded-xl border ${
                    activeKpiModal === "streak"
                      ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                      : activeKpiModal === "sessions"
                      ? "bg-indigo-500/15 text-indigo-500 border-indigo-500/30"
                      : activeKpiModal === "time"
                      ? "bg-violet-500/15 text-violet-500 border-violet-500/30"
                      : activeKpiModal === "volume"
                      ? "bg-fuchsia-500/15 text-fuchsia-500 border-fuchsia-500/30"
                      : "bg-sky-500/15 text-sky-500 border-sky-500/30"
                  }`}
                >
                  {activeKpiModal === "streak" && <Flame size={18} />}
                  {activeKpiModal === "sessions" && <Activity size={18} />}
                  {activeKpiModal === "time" && <Clock size={18} />}
                  {activeKpiModal === "distance" && <Route size={18} />}
                  {activeKpiModal === "volume" && <Icons.Layers size={18} />}
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {activeKpiModal === "streak"
                      ? "Aktiv-Streak"
                      : activeKpiModal === "sessions"
                      ? "Einheiten"
                      : activeKpiModal === "time"
                      ? "Trainingszeit"
                      : activeKpiModal === "volume"
                      ? "Gesamt-Volumen"
                      : kpis.runKm > 0
                      ? "Lauf- & Schwimmdistanz"
                      : "Schwimmdistanz"}
                  </div>
                  <div className="text-xs font-normal text-slate-500 dark:text-neutral-400 capitalize">
                    {activeKpiModal === "volume"
                      ? volumeScope === "month"
                        ? volumeStats.monthLabel
                        : volumeScope === "year"
                        ? volumeYear
                        : "Alle Zeiten"
                      : `Zeitraum: ${overallTrend.rangeLabel}`}
                  </div>
                </div>
              </ModalHeader>

              <ModalBody className="space-y-3 px-4 pt-1">
                {activeKpiModal === "streak" && (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                        <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          Wochen-Streak
                        </div>
                        <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {trainingStreak.weeks} Wo.
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-neutral-400 mt-0.5">
                          Rekord: {streakBreakdown.bestWeeks} Wo.
                        </div>
                      </div>
                      <div className="p-3 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                          Tage in Folge
                        </div>
                        <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {trainingStreak.days} Tage
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-neutral-400 mt-0.5">
                          Rekord: {streakBreakdown.bestDays} Tage
                        </div>
                      </div>
                    </div>

                    {/* Gym & Split-Tage */}
                    <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                          Gym · {streakBreakdown.splitLabel}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-neutral-400">
                          {streakBreakdown.gymGoal.thisWeekCount}/{streakBreakdown.gymGoal.target} diese Wo.
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-1 border-b border-slate-200/70 dark:border-neutral-700/60">
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-neutral-100">
                            Wochenziel ({streakBreakdown.gymGoal.target}× / Wo.)
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-neutral-400">
                            Rekord: {streakBreakdown.gymGoal.best} Wo.
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {streakBreakdown.gymGoal.doneThisWeek && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                              <Check size={10} /> Diese Wo.
                            </span>
                          )}
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {streakBreakdown.gymGoal.current} Wo.
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {streakBreakdown.splitDays.map((sd) => (
                          <div
                            key={sd.name}
                            className="flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-slate-700 dark:text-neutral-200 truncate">
                                {sd.name}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-neutral-400">
                                {sd.count}× gesamt · Zuletzt: {sd.lastDate} · Rekord: {sd.best} Wo.
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {sd.doneThisWeek ? (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                  <Check size={10} />
                                </span>
                              ) : null}
                              <span
                                className={`font-bold tabular-nums ${
                                  sd.current > 0
                                    ? "text-violet-600 dark:text-violet-300"
                                    : "text-slate-400 dark:text-neutral-500"
                                }`}
                              >
                                {sd.current} Wo.
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Disziplinen (Laufen, Freies Training, Schwimmen, Dehnen, Gym) */}
                    <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800 space-y-2.5 text-xs">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                        Disziplinen (Wochen-Streaks)
                      </div>
                      <div className="space-y-2">
                        {streakBreakdown.disciplines.map((d) => {
                          const DIcon = Icons[d.icon] || Icons.Dumbbell;
                          return (
                            <div
                              key={d.key}
                              className="flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`p-1.5 rounded-lg border shrink-0 ${d.badgeClass}`}>
                                  <DIcon size={13} />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-800 dark:text-neutral-100 truncate">
                                    {d.label}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-neutral-400">
                                    {d.count}× gesamt · Zuletzt: {d.lastDate} · Rekord: {d.best} Wo.
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {d.doneThisWeek && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    <Check size={10} /> {d.thisWeekCount}×
                                  </span>
                                )}
                                <span
                                  className={`font-bold tabular-nums ${
                                    d.current > 0
                                      ? "text-slate-900 dark:text-white"
                                      : "text-slate-400 dark:text-neutral-500"
                                  }`}
                                >
                                  {d.current} Wo.
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {activeKpiModal === "sessions" && (
                  <>
                    <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                          Gesamt
                        </div>
                        <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {kpis.totalSessions}{" "}
                          {kpis.totalSessions === 1 ? "Einheit" : "Einheiten"}
                        </div>
                      </div>
                      <div className="text-right text-xs font-semibold text-slate-700 dark:text-neutral-200 tabular-nums">
                        Ø {insights.avgSessionsPerWeek} / Woche
                      </div>
                    </div>

                    {distribution.length > 0 && (
                      <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800 space-y-2 text-xs">
                        {distribution.map((d) => (
                          <div
                            key={d.key}
                            className="flex items-center justify-between"
                          >
                            <span className="font-medium text-slate-700 dark:text-neutral-200">
                              {d.label}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {d.count} ({d.pct}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {activeKpiModal === "time" && (
                  <>
                    <div className="p-3.5 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                          Gesamtzeit
                        </div>
                        <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {kpis.totalMinutes >= 60
                            ? `${(kpis.totalMinutes / 60).toFixed(1)} h`
                            : `${kpis.totalMinutes} min`}
                        </div>
                      </div>
                      <div className="text-right text-xs font-semibold text-slate-700 dark:text-neutral-200 tabular-nums">
                        Ø {insights.avgMinutesPerWeek} min / Wo.
                      </div>
                    </div>

                    {activeDisciplineStats.some((d) => d.minutes > 0) && (
                      <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800 space-y-2 text-xs">
                        {activeDisciplineStats
                          .filter((d) => d.minutes > 0)
                          .map((d) => (
                            <div
                              key={d.key}
                              className="flex items-center justify-between"
                            >
                              <span className="font-medium text-slate-700 dark:text-neutral-200">
                                {d.label}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {d.minutes >= 60
                                  ? `${(d.minutes / 60).toFixed(1)} h`
                                  : `${d.minutes} min`}{" "}
                                (Ø {Math.round(d.minutes / d.count)} min)
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}

                {activeKpiModal === "distance" && (
                  <div className="space-y-2.5">
                    {kpis.runKm > 0 && (() => {
                      const runStat = activeDisciplineStats.find(
                        (d) => d.key === "running"
                      );
                      return (
                        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                              Laufen
                            </div>
                            <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                              {kpis.runKm.toFixed(1)} km
                            </div>
                          </div>
                          {runStat && (
                            <div className="text-right text-xs text-slate-600 dark:text-neutral-300 tabular-nums">
                              <div className="font-bold">
                                {runStat.count}{" "}
                                {runStat.count === 1 ? "Lauf" : "Läufe"}
                              </div>
                              {runStat.bestPace && (
                                <div>Beste Pace: {runStat.bestPace}</div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {kpis.swimM > 0 && (() => {
                      const swimStat = activeDisciplineStats.find(
                        (d) => d.key === "swimming"
                      );
                      return (
                        <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-between">
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                              Schwimmen
                            </div>
                            <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                              {kpis.swimM} m
                            </div>
                          </div>
                          {swimStat && (
                            <div className="text-right text-xs text-slate-600 dark:text-neutral-300 tabular-nums">
                              <div className="font-bold">
                                {swimStat.count}{" "}
                                {swimStat.count === 1 ? "Einheit" : "Einheiten"}
                              </div>
                              {swimStat.bestPace && (
                                <div>Beste Pace: {swimStat.bestPace}</div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {activeKpiModal === "volume" && (
                  <div className="space-y-3.5">
                    {/* Zeitraum-Reiter */}
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-neutral-800/90 text-xs font-semibold">
                      {[
                        { key: "month", label: "Monat" },
                        { key: "year", label: "Jahr" },
                        { key: "all", label: "Gesamt" },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setVolumeScope(tab.key)}
                          className={`py-1.5 rounded-xl transition-all ${
                            volumeScope === tab.key
                              ? "bg-gradient-to-r from-fuchsia-500 to-indigo-600 text-white shadow-sm"
                              : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Monats- / Jahres-Navigation */}
                    {volumeScope !== "all" && (
                      <div className="flex items-center justify-between px-2 py-1.5 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/60 dark:border-neutral-800">
                        <button
                          type="button"
                          aria-label="Vorheriger Zeitraum"
                          disabled={
                            volumeScope === "month"
                              ? !volumeStats.canPrevMonth
                              : !volumeStats.canPrevYear
                          }
                          onClick={() =>
                            volumeScope === "month"
                              ? shiftVolumeMonth(-1)
                              : shiftVolumeYear(-1)
                          }
                          className="p-1.5 rounded-xl text-slate-600 dark:text-neutral-300 disabled:opacity-30 hover:bg-white/80 dark:hover:bg-neutral-700/70 transition-colors"
                        >
                          <Icons.ChevronLeft size={16} />
                        </button>
                        <span className="text-xs font-bold text-slate-900 dark:text-white capitalize">
                          {volumeScope === "month"
                            ? volumeStats.monthLabel
                            : volumeYear}
                        </span>
                        <button
                          type="button"
                          aria-label="Nächster Zeitraum"
                          disabled={
                            volumeScope === "month"
                              ? !volumeStats.canNextMonth
                              : !volumeStats.canNextYear
                          }
                          onClick={() =>
                            volumeScope === "month"
                              ? shiftVolumeMonth(1)
                              : shiftVolumeYear(1)
                          }
                          className="p-1.5 rounded-xl text-slate-600 dark:text-neutral-300 disabled:opacity-30 hover:bg-white/80 dark:hover:bg-neutral-700/70 transition-colors"
                        >
                          <Icons.ChevronRight size={16} />
                        </button>
                      </div>
                    )}

                    {/* Hero-Kacheln */}
                    {volumeStats.sessionsCount > 0 && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-fuchsia-500/12 to-indigo-500/10 border border-fuchsia-500/20">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400">
                            Wiederholungen
                          </div>
                          <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {volumeStats.totalRepsAll.toLocaleString("de-DE")}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums mt-0.5">
                            {volumeStats.sessionsCount}{" "}
                            {volumeStats.sessionsCount === 1
                              ? "Einheit"
                              : "Einheiten"}
                            {volumeStats.totalMinutes > 0
                              ? ` · ${
                                  volumeStats.totalMinutes >= 60
                                    ? `${(volumeStats.totalMinutes / 60).toFixed(1)} h`
                                    : `${volumeStats.totalMinutes} min`
                                }`
                              : ""}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-neutral-800/60 border border-slate-200/70 dark:border-neutral-800">
                          {volumeStats.totalWeightKgAll > 0 ? (
                            <>
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                Bewegt
                              </div>
                              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                                {Math.round(
                                  volumeStats.totalWeightKgAll
                                ).toLocaleString("de-DE")}{" "}
                                <span className="text-sm font-bold text-slate-500">
                                  kg
                                </span>
                              </div>
                              {(volumeStats.runKm > 0 || volumeStats.swimM > 0) && (
                                <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums mt-0.5 truncate">
                                  {volumeStats.runKm > 0
                                    ? `${volumeStats.runKm.toFixed(1)} km`
                                    : ""}
                                  {volumeStats.runKm > 0 && volumeStats.swimM > 0
                                    ? " · "
                                    : ""}
                                  {volumeStats.swimM > 0
                                    ? `${volumeStats.swimM} m`
                                    : ""}
                                </div>
                              )}
                            </>
                          ) : volumeStats.runKm > 0 || volumeStats.swimM > 0 ? (
                            <>
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                                Distanz
                              </div>
                              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                                {volumeStats.runKm > 0
                                  ? `${volumeStats.runKm.toFixed(1)} km`
                                  : `${volumeStats.swimM} m`}
                              </div>
                              {volumeStats.runKm > 0 && volumeStats.swimM > 0 && (
                                <div className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums mt-0.5">
                                  + {volumeStats.swimM} m Schwimmen
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                                Übungen
                              </div>
                              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                                {volumeStats.exercises.length}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                                erfasst
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Übungs-Liste mit Proportional-Balken */}
                    {volumeStats.exercises.length > 0 ? (() => {
                      const maxReps = Math.max(
                        1,
                        ...volumeStats.exercises.map((e) => e.totalReps)
                      );
                      return (
                        <div className="rounded-2xl bg-slate-100/70 dark:bg-neutral-800/50 border border-slate-200/70 dark:border-neutral-800 p-3 space-y-2.5">
                          {volumeStats.exercises.map((ex, idx) => {
                            const pct = Math.max(
                              4,
                              Math.round((ex.totalReps / maxReps) * 100)
                            );
                            return (
                              <div key={ex.name} className="space-y-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <div className="flex items-baseline gap-2 min-w-0">
                                    <span className="text-[10px] font-bold text-slate-400 dark:text-neutral-500 tabular-nums w-4 shrink-0">
                                      {idx + 1}.
                                    </span>
                                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                      {ex.name}
                                    </span>
                                    <span className="text-[10px] text-slate-400 dark:text-neutral-500 tabular-nums shrink-0">
                                      {ex.sessionsCount}×
                                      {ex.bestSessionReps > 0
                                        ? ` · Max ${ex.bestSessionReps.toLocaleString("de-DE")}`
                                        : ""}
                                    </span>
                                  </div>
                                  <div className="text-right shrink-0 tabular-nums">
                                    <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                                      {ex.totalReps.toLocaleString("de-DE")}
                                    </span>
                                    <span className="text-[10px] text-slate-500 dark:text-neutral-400 ml-0.5">
                                      Wdh.
                                    </span>
                                    {ex.totalWeightKg > 0 && (
                                      <span className="text-[10px] text-slate-400 dark:text-neutral-500 ml-1.5">
                                        ·{" "}
                                        {Math.round(
                                          ex.totalWeightKg
                                        ).toLocaleString("de-DE")}{" "}
                                        kg
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-neutral-700/60 overflow-hidden">
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-indigo-500"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })() : (
                      <div className="rounded-2xl bg-slate-100/70 dark:bg-neutral-800/50 border border-slate-200/70 dark:border-neutral-800 py-6 px-4 text-center text-xs text-slate-500 dark:text-neutral-400">
                        {volumeStats.sessionsCount > 0
                          ? "In diesem Zeitraum wurden keine einzelnen Übungen geloggt."
                          : "Keine Einheiten in diesem Zeitraum erfasst."}
                      </div>
                    )}
                  </div>
                )}
              </ModalBody>

              <ModalFooter className="px-4 pb-5">
                <Button
                  className="w-full font-semibold"
                  variant="flat"
                  onPress={closeModal}
                >
                  Schließen
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
