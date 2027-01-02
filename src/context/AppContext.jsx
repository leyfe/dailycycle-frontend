// src/context/AppContext.jsx
import { createContext, useState, useEffect, useContext, useMemo, useRef } from "react";
import { toast } from "react-hot-toast";
import { api, lsGet, lsSet, toISO, addDays } from "../components";
import { AuthContext } from "./AuthContext";
import { GYM_SPLITS } from "@/utils/gymSplits";

export const AppContext = createContext();

export function AppProvider({ children }) {
  // 🔑 Token & User aus AuthContext
  const { user } = useContext(AuthContext);
  const token = user?.token || null;

  const [activeDate, setActiveDate] = useState(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  });

  const [groups, setGroups] = useState(lsGet("dailycycle.groups", []));
  const [habits, setHabits] = useState(lsGet("dailycycle.habits", []));
  const [completions, setCompletions] = useState(lsGet("dailycycle.completions", {}));
  const [sessions, setSessions] = useState(lsGet("dailycycle.sessions", []));
  const [gymConfig, setGymConfigState] = useState(() =>
    lsGet("dailycycle.gymConfig", { split: "ppl", daysPerWeek: 4 })
  );

  // Benutzer-Challenges: [{ id, title, mode: 'total'|'daily', target, unit, period: 'month'|'week', exerciseName, discipline }]
  const [challenges, setChallenges] = useState(() =>
    lsGet("dailycycle.challenges", [])
  );

  const saveChallenge = async (payload) => {
    const isUpdate = Boolean(payload.id);
    const tempId = payload.id || `ch_${Date.now()}`;
    const item = {
      id: tempId,
      title: String(payload.title || "").trim(),
      mode: ["daily", "single"].includes(payload.mode) ? payload.mode : "total",
      target: Number(payload.target || 0),
      unit: payload.unit || "reps",
      period: payload.period === "week" ? "week" : "month",
      exerciseName: payload.exerciseName || null,
      discipline: payload.discipline || null,
      startDate: payload.startDate || null,
      endDate: payload.endDate || null,
    };
    setChallenges((prev) => {
      const updated = isUpdate
        ? (prev || []).map((c) => (String(c.id) === String(tempId) ? item : c))
        : [item, ...(prev || [])];
      lsSet("dailycycle.challenges", updated);
      return updated;
    });
    try {
      const res = await apiAuth("?type=challenges", {
        method: "POST",
        _clientId: tempId,
        body: JSON.stringify(item),
      });
      if (!isUpdate && res?.id) {
        setChallenges((prev) => {
          const updated = prev.map((c) =>
            c.id === tempId ? { ...c, id: res.id } : c
          );
          lsSet("dailycycle.challenges", updated);
          return updated;
        });
      }
    } catch (err) {
      console.error("saveChallenge failed:", err);
      toast.error("Challenge konnte nicht synchronisiert werden");
    }
  };

  const deleteChallenge = async (id) => {
    const idStr = String(id);
    setChallenges((prev) => {
      const updated = (prev || []).filter((c) => String(c.id) !== idStr);
      lsSet("dailycycle.challenges", updated);
      return updated;
    });

    const queue = lsGet(OFFLINE_QUEUE_KEY, []);
    let removedQueued = false;
    if (Array.isArray(queue) && queue.length > 0) {
      const cleaned = queue.filter((q) => {
        if (
          q.path === "?type=challenges" &&
          q.method === "POST" &&
          q.clientId &&
          String(q.clientId) === idStr
        ) {
          removedQueued = true;
          return false;
        }
        return true;
      });
      if (removedQueued) {
        lsSet(OFFLINE_QUEUE_KEY, cleaned);
        setPendingSyncCount(cleaned.length);
      }
    }

    try {
      if (!removedQueued && (typeof id === "number" || /^\d+$/.test(idStr))) {
        await apiAuth(`?type=challenges&id=${id}`, { method: "DELETE" });
      }
    } catch {}
  };

  // Benutzer-Übungs-Präferenzen: { custom: { gym: [], free: [] }, hidden: { gym: [], free: [] }, quickLimit: 6 }
  const DEFAULT_EXERCISE_PREFS = {
    custom: { gym: [], free: [] },
    hidden: { gym: [], free: [] },
    quickLimit: 6,
  };
  const [exercisePrefs, setExercisePrefs] = useState(() => ({
    ...DEFAULT_EXERCISE_PREFS,
    ...(lsGet("dailycycle.exercisePrefs", {}) || {}),
  }));

  const saveExercisePrefs = async (updater) => {
    let updated;
    setExercisePrefs((prev) => {
      const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
      updated = {
        custom: { gym: [], free: [], ...(next.custom || {}) },
        hidden: { gym: [], free: [], ...(next.hidden || {}) },
        quickLimit: Number(next.quickLimit ?? 6),
      };
      lsSet("dailycycle.exercisePrefs", updated);
      return updated;
    });
    try {
      await apiAuth("?type=exercise_prefs", {
        method: "POST",
        body: JSON.stringify(updated),
      });
    } catch {}
  };

  const addCustomExercise = (disc, name) => {
    const clean = (name || "").trim();
    if (!clean) return;
    const key = disc === "free" ? "free" : "gym";
    saveExercisePrefs((prev) => {
      const curList = prev.custom?.[key] || [];
      const curHidden = prev.hidden?.[key] || [];
      const exists = curList.some((x) => x.toLowerCase() === clean.toLowerCase());
      return {
        ...prev,
        custom: {
          ...prev.custom,
          [key]: exists ? curList : [...curList, clean],
        },
        hidden: {
          ...prev.hidden,
          [key]: curHidden.filter((x) => x.toLowerCase() !== clean.toLowerCase()),
        },
      };
    });
  };

  const removeCustomExercise = (disc, name) => {
    const key = disc === "free" ? "free" : "gym";
    saveExercisePrefs((prev) => ({
      ...prev,
      custom: {
        ...prev.custom,
        [key]: (prev.custom?.[key] || []).filter(
          (x) => x.toLowerCase() !== String(name).toLowerCase()
        ),
      },
    }));
  };

  const toggleHiddenExercise = (disc, name) => {
    const key = disc === "free" ? "free" : "gym";
    saveExercisePrefs((prev) => {
      const cur = prev.hidden?.[key] || [];
      const isHidden = cur.some((x) => x.toLowerCase() === String(name).toLowerCase());
      return {
        ...prev,
        hidden: {
          ...prev.hidden,
          [key]: isHidden
            ? cur.filter((x) => x.toLowerCase() !== String(name).toLowerCase())
            : [...cur, name],
        },
      };
    });
  };
  const setGymConfig = (next) => {
    const updated =
      typeof next === "function" ? next(gymConfig) : { ...gymConfig, ...next };
    setGymConfigState(updated);
    lsSet("dailycycle.gymConfig", updated);

    const todayISO = toISO(new Date());
    addSplitChange({
      startDate: todayISO,
      split: updated.split,
      daysPerWeek: updated.daysPerWeek,
    });
  };

  // Scheduled split changes: [{ id, startDate: 'YYYY-MM-DD', split: 'ppl', daysPerWeek: 4 }]
  const [splitSchedule, setSplitSchedule] = useState(() =>
    lsGet("dailycycle.splitSchedule", [])
  );
  const addSplitChange = async (entry) => {
    const tempId = entry.id || `split_${Date.now()}`;
    const item = {
      id: tempId,
      startDate: entry.startDate,
      split: entry.split,
      daysPerWeek: Number(entry.daysPerWeek || 4),
    };
    setSplitSchedule((prev) => {
      const filtered = prev.filter((x) => x.startDate !== item.startDate);
      const updated = [...filtered, item].sort((a, b) =>
        a.startDate.localeCompare(b.startDate)
      );
      lsSet("dailycycle.splitSchedule", updated);
      return updated;
    });
    try {
      const res = await apiAuth("?type=split_schedule", {
        method: "POST",
        body: JSON.stringify(item),
      });
      if (res?.id) {
        setSplitSchedule((prev) => {
          const updated = prev.map((x) => (x.id === tempId ? { ...x, id: res.id } : x));
          lsSet("dailycycle.splitSchedule", updated);
          return updated;
        });
      }
    } catch {}
  };
  const deleteSplitChange = async (id) => {
    setSplitSchedule((prev) => {
      const updated = prev.filter((x) => x.id !== id);
      lsSet("dailycycle.splitSchedule", updated);
      return updated;
    });
    try {
      if (typeof id === "number" || /^\d+$/.test(String(id))) {
        await apiAuth(`?type=split_schedule&id=${id}`, { method: "DELETE" });
      }
    } catch {}
  };

  const getSplitForDate = (isoDate) => {
    const target = isoDate || toISO(new Date());
    const matches = (splitSchedule || [])
      .filter((s) => s.startDate <= target)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (matches.length > 0) {
      const latest = matches[matches.length - 1];
      return { split: latest.split, daysPerWeek: latest.daysPerWeek };
    }
    return gymConfig;
  };

  // Helper: Monday ISO ("YYYY-MM-DD") for any ISO date string
  const getWeekMondayISO = (isoDate) => {
    if (!isoDate) return "";
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const diff = (dt.getDay() + 6) % 7;
    dt.setDate(dt.getDate() - diff);
    return toISO(dt);
  };

  // Planned Testwoche Monday ISOs: ["YYYY-MM-DD", ...]
  const [plannedTestWeeks, setPlannedTestWeeks] = useState(() =>
    lsGet("dailycycle.plannedTestWeeks", [])
  );
  const isDateInTestWeek = (isoDate) =>
    plannedTestWeeks.includes(getWeekMondayISO(isoDate));

  const togglePlannedTestWeek = async (isoDate) => {
    const mondayISO = getWeekMondayISO(isoDate);
    if (!mondayISO) return;
    const existed = plannedTestWeeks.includes(mondayISO);
    setPlannedTestWeeks((prev) => {
      const exists = prev.includes(mondayISO);
      const next = exists
        ? prev.filter((d) => d !== mondayISO)
        : [...prev, mondayISO].sort();
      lsSet("dailycycle.plannedTestWeeks", next);
      return next;
    });
    try {
      if (existed) {
        await apiAuth(`?type=planned_test_weeks&monday_date=${encodeURIComponent(mondayISO)}`, {
          method: "DELETE",
        });
      } else {
        await apiAuth("?type=planned_test_weeks", {
          method: "POST",
          body: JSON.stringify({ monday_date: mondayISO }),
        });
      }
    } catch {}
  };
  // Monthly/periodic benchmark interval in days (30, 60, 90)
  const [testIntervalDays, setTestIntervalDaysState] = useState(() => {
    const val = Number(lsGet("dailycycle.testIntervalDays", 30));
    return [30, 60, 90].includes(val) ? val : 30;
  });

  const setTestIntervalDays = (days) => {
    const valid = [30, 60, 90].includes(Number(days)) ? Number(days) : 30;
    setTestIntervalDaysState(valid);
    lsSet("dailycycle.testIntervalDays", valid);
  };

  // Monthly benchmark Testtage: [{ id, date, notes, results: [{ name, weight, reps }] }]
  const [testDays, setTestDays] = useState(() =>
    lsGet("dailycycle.testDays", [])
  );

  const getDaysSinceLastTestForSplit = (isoDate, splitDay) => {
    if (!isoDate || !splitDay) return null;
    const targetSplit = String(splitDay).trim().toLowerCase();
    const refMs = new Date(`${String(isoDate).slice(0, 10)}T00:00:00`).getTime();
    let latestDate = null;
    for (const t of testDays || []) {
      const sName = String(t.splitDay || t.split_day || "")
        .trim()
        .toLowerCase();
      if (sName !== targetSplit || !t.date) continue;
      if (!latestDate || t.date > latestDate) latestDate = t.date;
    }
    if (!latestDate) return null;
    const lastMs = new Date(`${String(latestDate).slice(0, 10)}T00:00:00`).getTime();
    return Math.floor((refMs - lastMs) / 86400000);
  };

  const isSplitTestDue = (isoDate, splitDay, interval = testIntervalDays) => {
    if (!splitDay) return false;
    const days = getDaysSinceLastTestForSplit(isoDate, splitDay);
    if (days === null) return true;
    return days >= interval;
  };

  const hasTestDayForSplitInMonth = (isoDate, splitDay) =>
    !isSplitTestDue(isoDate, splitDay);

  // Body weight entries: [{ date: "YYYY-MM-DD", weight: number }, ...]
  const [bodyWeights, setBodyWeights] = useState(() =>
    lsGet("dailycycle.bodyWeights", [])
  );

  const logBodyWeight = async (weight, dateISO = toISO(new Date())) => {
    const val = Number(String(weight).replace(",", "."));
    if (!val || Number.isNaN(val) || val <= 0) return;
    const rounded = Number(val.toFixed(1));
    setBodyWeights((prev) => {
      const filtered = prev.filter((b) => b.date !== dateISO);
      const next = [...filtered, { date: dateISO, weight: rounded }].sort(
        (a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0)
      );
      lsSet("dailycycle.bodyWeights", next);
      return next;
    });
    try {
      await apiAuth("?type=body_weights", {
        method: "POST",
        body: JSON.stringify({ date: dateISO, weight: rounded }),
      });
    } catch {}
  };

  const deleteBodyWeight = async (dateISO) => {
    setBodyWeights((prev) => {
      const next = prev.filter((b) => b.date !== dateISO);
      lsSet("dailycycle.bodyWeights", next);
      return next;
    });
    try {
      await apiAuth(`?type=body_weights&date=${encodeURIComponent(dateISO)}`, {
        method: "DELETE",
      });
    } catch {}
  };

  // Detect new Personal Records compared to earlier sessions
  const detectSessionPRs = (newSession, existingList = sessions) => {
    if (!newSession) return [];
    const others = (existingList || []).filter(
      (s) => String(s.id) !== String(newSession.id)
    );
    const prs = [];

    for (const ex of newSession.exercises || []) {
      if (!ex?.name) continue;
      const exKey = ex.name.trim().toLowerCase();
      const list = Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;
      const curMaxW = list
        ? Math.max(0, ...list.map((st) => Number(st.weight || 0)))
        : Number(ex.weight || 0);
      const curMaxReps = list
        ? Math.max(0, ...list.map((st) => Number(st.reps || 0)))
        : Number(ex.reps || 0);

      let prevMaxW = 0;
      let prevMaxReps = 0;
      for (const s of others) {
        for (const pe of s.exercises || []) {
          if (!pe?.name || pe.name.trim().toLowerCase() !== exKey) continue;
          const pList =
            Array.isArray(pe.setList) && pe.setList.length > 0 ? pe.setList : null;
          const pw = pList
            ? Math.max(0, ...pList.map((st) => Number(st.weight || 0)))
            : Number(pe.weight || 0);
          const pr = pList
            ? Math.max(0, ...pList.map((st) => Number(st.reps || 0)))
            : Number(pe.reps || 0);
          if (pw > prevMaxW) prevMaxW = pw;
          if (pr > prevMaxReps) prevMaxReps = pr;
        }
      }

      if (curMaxW > 0 && prevMaxW > 0 && curMaxW > prevMaxW) {
        prs.push(`${ex.name} ${curMaxW} kg`);
      } else if (curMaxW === 0 && curMaxReps > 0 && prevMaxReps > 0 && curMaxReps > prevMaxReps) {
        prs.push(`${ex.name} ${curMaxReps} Wdh`);
      }
    }

    if (newSession.discipline === "running" && Number(newSession.distance) > 0) {
      const prevRuns = others.filter((s) => s.discipline === "running");
      const prevBestKm = Math.max(
        0,
        ...prevRuns.map((s) => Number(s.distance || 0))
      );
      if (prevBestKm > 0 && Number(newSession.distance) > prevBestKm) {
        prs.push(`Laufen ${Number(newSession.distance)} km`);
      }
      if (Number(newSession.distance) >= 1 && Number(newSession.duration) > 0) {
        const curPace = Number(newSession.duration) / Number(newSession.distance);
        const prevPaces = prevRuns
          .filter((s) => Number(s.distance) >= 1 && Number(s.duration) > 0)
          .map((s) => Number(s.duration) / Number(s.distance));
        if (prevPaces.length > 0 && curPace < Math.min(...prevPaces)) {
          const sec = Math.round(curPace * 60);
          prs.push(`Beste Pace ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}/km`);
        }
      }
    }

    if (newSession.discipline === "swimming" && Number(newSession.distance) > 0) {
      const prevBestM = Math.max(
        0,
        ...others
          .filter((s) => s.discipline === "swimming")
          .map((s) => Number(s.distance || 0))
      );
      if (prevBestM > 0 && Number(newSession.distance) > prevBestM) {
        prs.push(`Schwimmen ${Number(newSession.distance)} m`);
      }
    }

    if (newSession.discipline === "bike" && Number(newSession.distance) > 0) {
      const prevBikes = others.filter((s) => s.discipline === "bike");
      const prevBestKm = Math.max(
        0,
        ...prevBikes.map((s) => Number(s.distance || 0))
      );
      if (prevBestKm > 0 && Number(newSession.distance) > prevBestKm) {
        prs.push(`Bike ${Number(newSession.distance)} km`);
      }
    }

    return prs;
  };

  // Live active workout session (persisted across phone sleep, reloads, tabs & devices)
  const [activeSession, setActiveSession] = useState(() =>
    lsGet("dailycycle.activeSession", null)
  );
  const activeSyncTimerRef = useRef(null);

  const syncActiveSessionToServer = (sessionObj) => {
    if (activeSyncTimerRef.current) clearTimeout(activeSyncTimerRef.current);
    activeSyncTimerRef.current = setTimeout(() => {
      if (sessionObj) {
        apiAuth("?type=active_session", {
          method: "POST",
          body: JSON.stringify(sessionObj),
        }).catch(() => {});
      }
    }, 250);
  };

  const startOrUpdateActiveSession = (updater) => {
    setActiveSession((prev) => {
      const next =
        typeof updater === "function"
          ? updater(prev)
          : {
              id: prev?.id || `live_${Date.now()}`,
              startedAt: prev?.startedAt || Date.now(),
              date: prev?.date || toISO(new Date()),
              discipline: "gym",
              intensity: 7,
              exercises: [],
              notes: "",
              ...(prev || {}),
              ...updater,
            };
      if (next) {
        lsSet("dailycycle.activeSession", next);
        syncActiveSessionToServer(next);
      } else {
        localStorage.removeItem("dailycycle.activeSession");
        if (activeSyncTimerRef.current) clearTimeout(activeSyncTimerRef.current);
        apiAuth("?type=active_session", { method: "DELETE" }).catch(() => {});
      }
      return next;
    });
  };

  const discardActiveSession = () => {
    if (activeSyncTimerRef.current) clearTimeout(activeSyncTimerRef.current);
    setActiveSession(null);
    localStorage.removeItem("dailycycle.activeSession");
    // Verhindere, dass eine abgebrochene Offline-Session beim Reconnect hochgeladen wird
    const queue = lsGet(OFFLINE_QUEUE_KEY, []);
    const hadQueuedPost =
      Array.isArray(queue) &&
      queue.some((q) => q.path === "?type=active_session" && q.method === "POST");
    if (Array.isArray(queue) && queue.length > 0) {
      const cleaned = queue.filter((q) => q.path !== "?type=active_session");
      lsSet(OFFLINE_QUEUE_KEY, cleaned);
      setPendingSyncCount(cleaned.length);
    }
    if (!hadQueuedPost || (typeof navigator !== "undefined" && navigator.onLine)) {
      apiAuth("?type=active_session", { method: "DELETE" }).catch(() => {});
    }
  };

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "dailycycle.activeSession") {
        try {
          setActiveSession(e.newValue ? JSON.parse(e.newValue) : null);
        } catch {}
      }
    };
    const refreshRemoteActive = async () => {
      try {
        const remote = await apiAuth("?type=active_session");
        if (remote && typeof remote === "object" && remote.id) {
          setActiveSession(remote);
          lsSet("dailycycle.activeSession", remote);
        } else if (remote === null) {
          setActiveSession(null);
          localStorage.removeItem("dailycycle.activeSession");
        }
      } catch {}
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshRemoteActive();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refreshRemoteActive);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refreshRemoteActive);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const logTestDay = async (payload) => {
    const tempId = payload.id || `test_${Date.now()}`;
    const item = {
      id: tempId,
      date: payload.date || toISO(new Date()),
      splitDay: payload.splitDay || "",
      notes: payload.notes || "",
      results: Array.isArray(payload.results) ? payload.results : [],
    };
    setTestDays((prev) => {
      const updated = [item, ...prev].sort((a, b) => (a.date < b.date ? 1 : -1));
      lsSet("dailycycle.testDays", updated);
      return updated;
    });
    try {
      const res = await apiAuth("?type=test_days", {
        method: "POST",
        body: JSON.stringify(item),
      });
      if (res?.id) {
        setTestDays((prev) => {
          const updated = prev.map((x) => (x.id === tempId ? { ...x, id: res.id } : x));
          lsSet("dailycycle.testDays", updated);
          return updated;
        });
      }
    } catch {}
    return item;
  };
  const deleteTestDay = async (id) => {
    setTestDays((prev) => {
      const updated = prev.filter((x) => x.id !== id);
      lsSet("dailycycle.testDays", updated);
      return updated;
    });
    try {
      if (typeof id === "number" || /^\d+$/.test(String(id))) {
        await apiAuth(`?type=test_days&id=${id}`, { method: "DELETE" });
      }
    } catch {}
  };
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const [hoveredHabitId, setHoveredHabitId] = useState(null);
  const [accentColor, setAccentColor] = useState(
    localStorage.getItem("dailycycle.accentColor") || "emerald"
  );

  useEffect(() => {
    localStorage.setItem("dailycycle.accentColor", accentColor);
  }, [accentColor]);

  // Offline-Queue in localStorage + automatische Synchronisation bei Reconnect
  const OFFLINE_QUEUE_KEY = "dailycycle.offlineQueue";
  const syncingQueueRef = useRef(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(() => {
    const q = lsGet(OFFLINE_QUEUE_KEY, []);
    return Array.isArray(q) ? q.length : 0;
  });
  const [isSyncing, setIsSyncing] = useState(false);

  const enqueueOfflineMutation = (path, options = {}) => {
    const method = (options.method || "POST").toUpperCase();
    let queue = lsGet(OFFLINE_QUEUE_KEY, []);
    if (!Array.isArray(queue)) queue = [];

    if (path === "?type=active_session") {
      // Nur den neuesten Stand behalten; bei DELETE alle vorherigen POSTs verwerfen
      queue = queue.filter(
        (q) => !(q.path === "?type=active_session" && q.method === "POST")
      );
    }

    queue.push({
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      path,
      method,
      body: options.body || null,
      ...(options._clientId ? { clientId: String(options._clientId) } : {}),
    });
    lsSet(OFFLINE_QUEUE_KEY, queue);
    setPendingSyncCount(queue.length);
  };

  // Hilfsfunktion: alle API-Calls automatisch mit Token (und Offline-Queue für Mutationen)
  const apiAuth = async (path, options = {}) => {
    const { _fromQueue, _clientId, ...fetchOptions } = options;
    const method = (fetchOptions.method || "GET").toUpperCase();
    const isMutation = method !== "GET" && !_fromQueue;

    if (isMutation && typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineMutation(path, options);
      return { ok: true, queued: true };
    }

    const headers = {
      "Content-Type": "application/json",
      ...(fetchOptions.headers || {}),
    };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    try {
      return await api(path, { ...fetchOptions, headers });
    } catch (err) {
      const isNetworkErr =
        (typeof navigator !== "undefined" && !navigator.onLine) ||
        err instanceof TypeError ||
        /fetch|network/i.test(err?.message || "");
      if (isMutation && isNetworkErr) {
        enqueueOfflineMutation(path, options);
        return { ok: true, queued: true };
      }
      throw err;
    }
  };

  const flushOfflineQueue = async () => {
    if (syncingQueueRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (!token) return;
    const queue = lsGet(OFFLINE_QUEUE_KEY, []);
    if (!Array.isArray(queue) || queue.length === 0) return;

    syncingQueueRef.current = true;
    setIsSyncing(true);
    const remaining = [];
    let syncedCount = 0;

    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        try {
          await apiAuth(item.path, {
            method: item.method,
            body: item.body,
            _fromQueue: true,
          });
          syncedCount++;
        } catch (err) {
          const isNetworkErr =
            (typeof navigator !== "undefined" && !navigator.onLine) ||
            err instanceof TypeError ||
            /fetch|network/i.test(err?.message || "");
          if (isNetworkErr) {
            remaining.push(...queue.slice(i));
            break;
          }
        }
      }
      lsSet(OFFLINE_QUEUE_KEY, remaining);
      setPendingSyncCount(remaining.length);
      if (syncedCount > 0 && remaining.length === 0) {
        toast.success(
          syncedCount === 1
            ? "Offline-Änderung synchronisiert"
            : `${syncedCount} Offline-Änderungen synchronisiert`
        );
        loadAll();
      }
    } finally {
      syncingQueueRef.current = false;
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      flushOfflineQueue();
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [token]);

  const loadAll = async () => {
    try {
      const [h, g] = await Promise.all([
        apiAuth("?type=habits"),
        apiAuth("?type=groups"),
      ]);

      const allGroups = Array.isArray(g) ? g : lsGet("dailycycle.groups", []);
      const fixedHabits = (h?.length ? h : lsGet("dailycycle.habits", [])).map((hb) => {
        if (!hb.group_id && hb.group) {
          const match = allGroups.find((gx) => gx.name === hb.group);
          if (match) return { ...hb, group_id: match.id };
        }
        return hb;
      });

      setGroups(allGroups);
      setHabits(Array.isArray(h) ? fixedHabits : lsGet("dailycycle.habits", []));

      const map = {};
      for (const hb of fixedHabits) {
        const rows = await apiAuth(`?type=habit_progress&habit_id=${hb.id}`);
        map[hb.id] = Object.fromEntries(
          (rows || []).map((r) => [r.date, Number(r.count)])
        );
      }
      setCompletions(map);

      // Try loading sessions, split_schedule & test_days from backend
      try {
        const remoteSessions = await apiAuth("?type=habit_session");
        if (Array.isArray(remoteSessions)) {
          const localSessions = lsGet("dailycycle.sessions", []);
          const localById = new Map(localSessions.map((s) => [String(s.id), s]));
          const pendingLocal = localSessions.filter((s) =>
            String(s.id || "").startsWith("temp_")
          );
          const merged = [
            ...pendingLocal,
            ...remoteSessions.map((rs) => ({
              ...rs,
              ...(localById.get(String(rs.id)) || {}),
            })),
          ];
          setSessions(merged);
          lsSet("dailycycle.sessions", merged);
        }
      } catch {}

      try {
        const remoteSplits = await apiAuth("?type=split_schedule");
        if (Array.isArray(remoteSplits) && remoteSplits.length > 0) {
          setSplitSchedule(remoteSplits);
          lsSet("dailycycle.splitSchedule", remoteSplits);
          const todayISO = toISO(new Date());
          const active = remoteSplits
            .filter((s) => s.startDate <= todayISO)
            .sort((a, b) => a.startDate.localeCompare(b.startDate));
          if (active.length > 0) {
            const latest = active[active.length - 1];
            const syncedCfg = {
              split: latest.split,
              daysPerWeek: Number(latest.daysPerWeek || 4),
            };
            setGymConfigState(syncedCfg);
            lsSet("dailycycle.gymConfig", syncedCfg);
          }
        }
      } catch {}

      try {
        const remoteActive = await apiAuth("?type=active_session");
        if (remoteActive && typeof remoteActive === "object" && remoteActive.id) {
          setActiveSession(remoteActive);
          lsSet("dailycycle.activeSession", remoteActive);
        } else if (remoteActive === null) {
          setActiveSession(null);
          localStorage.removeItem("dailycycle.activeSession");
        }
      } catch {}

      try {
        const remoteTests = await apiAuth("?type=test_days");
        if (Array.isArray(remoteTests) && remoteTests.length > 0) {
          setTestDays(remoteTests);
          lsSet("dailycycle.testDays", remoteTests);
        }
      } catch {}

      try {
        const remoteWeights = await apiAuth("?type=body_weights");
        if (Array.isArray(remoteWeights) && remoteWeights.length > 0) {
          setBodyWeights(remoteWeights);
          lsSet("dailycycle.bodyWeights", remoteWeights);
        }
      } catch {}

      try {
        const remoteTestWeeks = await apiAuth("?type=planned_test_weeks");
        if (Array.isArray(remoteTestWeeks) && remoteTestWeeks.length > 0) {
          setPlannedTestWeeks(remoteTestWeeks);
          lsSet("dailycycle.plannedTestWeeks", remoteTestWeeks);
        }
      } catch {}

      try {
        const remoteChallenges = await apiAuth("?type=challenges");
        if (Array.isArray(remoteChallenges)) {
          const queue = lsGet(OFFLINE_QUEUE_KEY, []);
          const queuedChallengeIds = new Set(
            (Array.isArray(queue) ? queue : [])
              .filter((q) => q.path === "?type=challenges" && q.clientId)
              .map((q) => String(q.clientId))
          );
          setChallenges((prev) => {
            const pendingLocal = (prev || []).filter((c) =>
              queuedChallengeIds.has(String(c.id || ""))
            );
            const merged = [...pendingLocal, ...remoteChallenges];
            lsSet("dailycycle.challenges", merged);
            return merged;
          });
        }
      } catch {}

      try {
        const remoteExPrefs = await apiAuth("?type=exercise_prefs");
        if (remoteExPrefs && typeof remoteExPrefs === "object") {
          const mergedPrefs = {
            custom: { gym: [], free: [], ...(remoteExPrefs.custom || {}) },
            hidden: { gym: [], free: [], ...(remoteExPrefs.hidden || {}) },
            quickLimit: Number(remoteExPrefs.quickLimit ?? 6),
          };
          setExercisePrefs(mergedPrefs);
          lsSet("dailycycle.exercisePrefs", mergedPrefs);
        }
      } catch {}

      lsSet("dailycycle.groups", allGroups);
      lsSet("dailycycle.habits", fixedHabits);
      lsSet("dailycycle.completions", map);
    } catch (err) {
      console.error("Load error:", err);
    }
  };

  const lastLoadRef = useRef(0);

  useEffect(() => {
    if (!token) return;
    lastLoadRef.current = Date.now();
    flushOfflineQueue().finally(() => loadAll());

    const refreshOnReturn = () => {
      if (document.visibilityState !== "visible") return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (Date.now() - lastLoadRef.current < 15000) return;
      lastLoadRef.current = Date.now();
      flushOfflineQueue().finally(() => loadAll());
    };
    window.addEventListener("focus", refreshOnReturn);
    document.addEventListener("visibilitychange", refreshOnReturn);
    return () => {
      window.removeEventListener("focus", refreshOnReturn);
      document.removeEventListener("visibilitychange", refreshOnReturn);
    };
  }, [token]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
  }, [theme]);

  const increment = async (habitId, date) => {
    const iso = toISO(date);
    setCompletions((prev) => {
      const copy = structuredClone(prev || {});
      if (!copy[habitId]) copy[habitId] = {};
      copy[habitId][iso] = (copy[habitId][iso] || 0) + 1;
      lsSet("dailycycle.completions", copy);
      return copy;
    });
    try {
      await apiAuth(`?type=habit_progress&habit_id=${habitId}`, {
        method: "POST",
        body: JSON.stringify({ date: iso }),
      });
    } catch (err) {
      console.warn("Increment API failed:", err);
    }
    if (navigator.vibrate) navigator.vibrate(20);
  };

  const deleteHabit = async (habit) => {
    try {
      await apiAuth(`id=${habit.id}`, { method: "DELETE" });
      setHabits((prev) => {
        const updated = prev.filter((h) => h.id !== habit.id);
        lsSet("dailycycle.habits", updated);
        return updated;
      });
      toast.success(`"${habit.name}" gelöscht`);
    } catch (err) {
      console.error(err);
      toast.error("Fehler beim Löschen der Gewohnheit");
    }
  };

  const saveHabit = async (payload) => {
    try {
      const isUpdate = !!payload.id;
      const createdOrOk = await apiAuth(
        isUpdate ? `?type=habits&id=${payload.id}` : `?type=habits`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      let savedItem;
      if (isUpdate) {
        savedItem = { ...payload };
        setHabits((hs) => {
          const updated = hs.map((h) =>
            h.id === payload.id ? { ...h, ...payload } : h
          );
          lsSet("dailycycle.habits", updated);
          return updated;
        });
      } else {
        const id = createdOrOk?.id || (Math.random() * 1e9) | 0;
        savedItem = { ...payload, id };
        setHabits((hs) => {
          const arr = [savedItem, ...hs];
          lsSet("dailycycle.habits", arr);
          return arr;
        });
      }
      if (!createdOrOk?.queued) {
        await loadAll();
      }
      toast.success(`"${payload.name}" ${isUpdate ? "aktualisiert" : "hinzugefügt"}`);
      return savedItem;
    } catch (err) {
      console.error("saveHabit failed:", err);
      toast.error("Fehler beim Speichern der Gewohnheit");
    }
  };

  const saveGroup = async (payload) => {
    const cleanName = (payload?.name || "").trim();
    if (!cleanName) return;
    const body = {
      name: cleanName,
      color: payload.color || "#6366f1",
      sort_order: payload.sort_order ?? (groups?.length || 0),
    };
    try {
      const isUpdate = !!payload.id;
      const res = await apiAuth(
        isUpdate ? `?type=groups&id=${payload.id}` : `?type=groups`,
        {
          method: "POST",
          body: JSON.stringify(body),
        }
      );
      let savedGroup;
      if (isUpdate) {
        savedGroup = { ...body, id: payload.id };
        setGroups((gs) => {
          const next = gs.map((g) => (g.id === payload.id ? { ...g, ...body } : g));
          lsSet("dailycycle.groups", next);
          return next;
        });
      } else {
        const id = res?.id || (Math.random() * 1e9) | 0;
        savedGroup = { ...body, id };
        setGroups((gs) => {
          const next = [...gs, savedGroup];
          lsSet("dailycycle.groups", next);
          return next;
        });
      }
      toast.success(`Gruppe "${cleanName}" ${isUpdate ? "aktualisiert" : "angelegt"}`);
      return savedGroup;
    } catch (err) {
      console.error("saveGroup failed:", err);
      toast.error("Fehler beim Speichern der Gruppe");
    }
  };

  const deleteGroup = async (id) => {
    setGroups((gs) => {
      const next = gs.filter((g) => String(g.id) !== String(id));
      lsSet("dailycycle.groups", next);
      return next;
    });
    try {
      await apiAuth(`?type=groups&id=${id}`, { method: "DELETE" });
      toast.success("Gruppe gelöscht");
    } catch {
      toast.error("Fehler beim Löschen der Gruppe");
    }
  };

  const reorderGroups = async (nextList) => {
    const withOrder = nextList.map((g, idx) => ({ ...g, sort_order: idx }));
    setGroups(withOrder);
    lsSet("dailycycle.groups", withOrder);
    try {
      const payload = withOrder.map((g, idx) => ({ id: g.id, sort_order: idx }));
      await apiAuth("?type=groups", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch {
      toast.error("Fehler beim Sortieren der Gruppen");
    }
  };

  // Find a matching weekly routine habit for a logged session so both stay in sync
  const findMatchingHabit = (session) => {
    const disc = session.discipline || "gym";
    const focus = (session.focus || "").toLowerCase();
    const hName = (session.habit_name || "").toLowerCase();

    const aliases = {
      "brust & rücken": ["brust & rücken", "brust", "rücken"],
      "schultern & arme": ["schultern & arme", "arme & schultern", "arme", "schultern"],
      beine: ["beine", "leg", "legs"],
      oberkörper: ["oberkörper", "upper body"],
      laufen: ["laufen", "joggen"],
      schwimmen: ["schwimmen"],
      dehnen: ["dehnen", "mobility", "stretch"],
    };

    const targetTerms = aliases[focus] || (focus ? [focus] : []);
    for (const h of habits || []) {
      const name = (h.name || "").toLowerCase().trim();
      if (targetTerms.some((t) => name.includes(t))) return h;
      if (hName && name && (hName.includes(name) || name.includes(hName))) return h;
    }

    // Fallback: match by discipline keywords
    if (disc === "running") {
      return (habits || []).find((h) => /lauf|jog|run/i.test(h.name || ""));
    }
    if (disc === "swimming") {
      return (habits || []).find((h) => /schwimm|swim/i.test(h.name || ""));
    }
    if (disc === "stretching") {
      return (habits || []).find((h) => /dehn|stretch|mobil/i.test(h.name || ""));
    }
    return null;
  };

  const logSession = async (sessionPayload) => {
    const localId = sessionPayload.id || `sess_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const matchedHabit = !sessionPayload.habit_id
      ? findMatchingHabit(sessionPayload)
      : null;

    const entry = {
      ...sessionPayload,
      habit_id: sessionPayload.habit_id || matchedHabit?.id || null,
      id: localId,
      date: sessionPayload.date || toISO(activeDate),
      createdAt: sessionPayload.createdAt || new Date().toISOString(),
    };

    // Gleiches einzelnes Freies Training am selben Tag (z. B. morgens 25 + abends 2x25 Liegestütze)
    // zu einer Einheit zusammenfassen; bei mehreren/anderen Übungen getrennt lassen.
    const toSetList = (ex) => {
      if (Array.isArray(ex?.setList) && ex.setList.length > 0) return ex.setList;
      const n = Math.max(1, Number(ex?.sets || 1));
      return Array.from({ length: n }, () => ({
        reps: Number(ex?.reps || 0),
        weight: Number(ex?.weight || 0),
      }));
    };

    if (
      entry.discipline === "free" &&
      Array.isArray(entry.exercises) &&
      entry.exercises.length === 1 &&
      entry.exercises[0]?.name
    ) {
      const targetExName = entry.exercises[0].name.trim().toLowerCase();
      const existing = (sessions || []).find(
        (s) =>
          s.date === entry.date &&
          s.discipline === "free" &&
          Array.isArray(s.exercises) &&
          s.exercises.length === 1 &&
          String(s.exercises[0]?.name || "").trim().toLowerCase() === targetExName
      );
      if (existing) {
        const mergedSetList = [
          ...toSetList(existing.exercises[0]),
          ...toSetList(entry.exercises[0]),
        ];
        const maxReps = Math.max(
          0,
          ...mergedSetList.map((st) => Number(st.reps || 0))
        );
        const maxWeight = Math.max(
          0,
          ...mergedSetList.map((st) => Number(st.weight || 0))
        );
        const mergedExercise = {
          ...existing.exercises[0],
          sets: mergedSetList.length,
          reps: maxReps,
          weight: maxWeight,
          setList: mergedSetList,
        };
        const mergedNotes = [existing.notes, entry.notes]
          .map((x) => String(x || "").trim())
          .filter(Boolean)
          .filter((v, i, arr) => arr.indexOf(v) === i)
          .join(" · ");
        const mergedSession = {
          ...existing,
          exercises: [mergedExercise],
          duration: Number(existing.duration || 0) + Number(entry.duration || 0),
          notes: mergedNotes,
          endedAt: entry.endedAt || existing.endedAt || null,
        };
        await updateSession(existing.id, mergedSession);
        return mergedSession;
      }
    }

    // Save locally immediately for instant UI & stats feedback
    setSessions((prev) => {
      const updated = [entry, ...prev];
      lsSet("dailycycle.sessions", updated);
      return updated;
    });

    // Sync matching routine completion locally so routine card updates immediately
    if (entry.habit_id) {
      setCompletions((prev) => {
        const copy = structuredClone(prev || {});
        if (!copy[entry.habit_id]) copy[entry.habit_id] = {};
        copy[entry.habit_id][entry.date] = (copy[entry.habit_id][entry.date] || 0) + 1;
        lsSet("dailycycle.completions", copy);
        return copy;
      });
    }

      // Also sync to backend if available
    try {
      const res = await apiAuth("?type=habit_session", {
        method: "POST",
        _clientId: localId,
        body: JSON.stringify({
          habit_id: entry.habit_id,
          habit_name: entry.habit_name || "",
          intensity: Number(entry.intensity || 5),
          duration: Number(entry.duration || 0),
          distance: entry.distance ? Number(entry.distance) : null,
          discipline: entry.discipline,
          focus: entry.focus || "",
          notes: entry.notes || "",
          exercises: Array.isArray(entry.exercises) ? entry.exercises : [],
          startedAt: entry.startedAt || null,
          endedAt: entry.endedAt || null,
          date: entry.date,
        }),
      });
      if (res?.id) {
        setSessions((prev) => {
          const updated = prev.map((s) => (s.id === localId ? { ...s, id: res.id } : s));
          lsSet("dailycycle.sessions", updated);
          return updated;
        });
      }
    } catch (err) {
      console.warn("Session API sync failed (saved locally):", err);
    }

    return entry;
  };

  const finishActiveSession = async (overrideData = null) => {
    const current = overrideData || activeSession;
    if (!current) return null;
    const endedAt = Date.now();
    const elapsedMin = current.startedAt
      ? Math.max(1, Math.round((endedAt - current.startedAt) / 60000))
      : 0;
    const saved = await logSession({
      ...current,
      startedAt: current.startedAt || endedAt,
      endedAt,
      duration: Number(current.duration) > 0 ? Number(current.duration) : elapsedMin,
    });
    discardActiveSession();
    return saved;
  };

  const updateSession = async (sessionId, updatedFields) => {
    const idStr = String(sessionId);
    setSessions((prev) => {
      const updated = prev.map((s) =>
        String(s.id) === idStr ? { ...s, ...updatedFields } : s
      );
      lsSet("dailycycle.sessions", updated);
      return updated;
    });

    // Falls noch in der Offline-Queue, gespeicherten POST-Body mit aktualisieren
    const queue = lsGet(OFFLINE_QUEUE_KEY, []);
    if (Array.isArray(queue) && queue.length > 0) {
      let touched = false;
      const nextQueue = queue.map((q) => {
        if (
          q.path === "?type=habit_session" &&
          q.method === "POST" &&
          q.clientId &&
          String(q.clientId) === idStr &&
          q.body
        ) {
          try {
            const parsed = JSON.parse(q.body);
            touched = true;
            return { ...q, body: JSON.stringify({ ...parsed, ...updatedFields }) };
          } catch {}
        }
        return q;
      });
      if (touched) lsSet(OFFLINE_QUEUE_KEY, nextQueue);
    }

    try {
      if (typeof sessionId === "number" || /^\d+$/.test(idStr)) {
        await apiAuth(`?type=habit_session&id=${sessionId}`, {
          method: "POST",
          body: JSON.stringify({ id: sessionId, ...updatedFields }),
        });
      }
    } catch {}
  };

  const deleteSession = async (sessionId) => {
    const idStr = String(sessionId);
    const target = (sessions || []).find((s) => String(s.id) === idStr);

    setSessions((prev) => {
      const updated = prev.filter((s) => String(s.id) !== idStr);
      lsSet("dailycycle.sessions", updated);
      return updated;
    });

    // Zugehörige Routine-Completion ebenfalls lokal herunterzählen, damit
    // Konsistenz-Heatmap, Streak und Routine-Kachel sofort aktuell sind.
    if (target?.habit_id && target?.date) {
      setCompletions((prev) => {
        const copy = structuredClone(prev || {});
        const byHabit = copy[target.habit_id];
        if (byHabit && byHabit[target.date] != null) {
          const nextVal = Number(byHabit[target.date]) - 1;
          if (nextVal > 0) {
            byHabit[target.date] = nextVal;
          } else {
            delete byHabit[target.date];
          }
          lsSet("dailycycle.completions", copy);
        }
        return copy;
      });
    }

    // Falls das Training offline erstellt wurde und noch in der Sync-Queue liegt:
    // aus der Queue entfernen, damit es beim Reconnect nicht hochgeladen wird.
    const queue = lsGet(OFFLINE_QUEUE_KEY, []);
    let removedQueuedCreate = false;
    if (Array.isArray(queue) && queue.length > 0) {
      const cleaned = queue.filter((q) => {
        if (
          q.path === "?type=habit_session" &&
          q.method === "POST" &&
          q.clientId &&
          String(q.clientId) === idStr
        ) {
          removedQueuedCreate = true;
          return false;
        }
        return true;
      });
      if (removedQueuedCreate) {
        lsSet(OFFLINE_QUEUE_KEY, cleaned);
        setPendingSyncCount(cleaned.length);
      }
    }

    try {
      if (!removedQueuedCreate && (typeof sessionId === "number" || /^\d+$/.test(idStr))) {
        await apiAuth(`?type=habit_session&id=${sessionId}`, { method: "DELETE" });
      }
    } catch {}
  };

  const resetToday = async (habit) => {
    const iso = toISO(activeDate);
    setCompletions((prev) => {
      const copy = { ...prev };
      const by = { ...(copy[habit.id] || {}) };
      delete by[iso];
      copy[habit.id] = by;
      lsSet("dailycycle.completions", copy);
      return copy;
    });
    try {
      await apiAuth(`?type=habit_progress&habit_id=${habit.id}&date=${iso}`, {
        method: "DELETE",
      });
    } catch (err) {
      console.error("Fehler beim Zurücksetzen:", err);
    }
  };

  // Overall training streak (consecutive days with >=1 session or completion, plus consecutive active weeks)
  const trainingStreak = useMemo(() => {
    const activeDates = new Set();
    for (const s of sessions || []) {
      if (s?.date) activeDates.add(s.date);
    }
    for (const hMap of Object.values(completions || {})) {
      for (const [iso, val] of Object.entries(hMap || {})) {
        if (Number(val) > 0) activeDates.add(iso);
      }
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = toISO(today);
    const yesterdayISO = toISO(addDays(today, -1));

    let dayStreak = 0;
    let cursor = activeDates.has(todayISO)
      ? today
      : activeDates.has(yesterdayISO)
      ? addDays(today, -1)
      : null;

    while (cursor && activeDates.has(toISO(cursor))) {
      dayStreak += 1;
      cursor = addDays(cursor, -1);
    }

    // Weekly streak (consecutive weeks with >=1 training)
    const getMonday = (d) => {
      const copy = new Date(d);
      copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
      copy.setHours(0, 0, 0, 0);
      return copy;
    };
    const activeWeeks = new Set();
    for (const iso of activeDates) {
      const d = new Date(`${iso}T00:00:00`);
      if (!Number.isNaN(d.getTime())) activeWeeks.add(toISO(getMonday(d)));
    }

    let weekStreak = 0;
    let wCursor = getMonday(today);
    if (!activeWeeks.has(toISO(wCursor))) {
      wCursor = addDays(wCursor, -7);
    }
    while (activeWeeks.has(toISO(wCursor))) {
      weekStreak += 1;
      wCursor = addDays(wCursor, -7);
    }

    return {
      days: dayStreak,
      weeks: weekStreak,
      trainedToday: activeDates.has(todayISO),
    };
  }, [sessions, completions]);

  // Individual weekly streaks: Gym goal (daysPerWeek), per split day, and per discipline
  const detailedStreaks = useMemo(() => {
    const getMonday = (d) => {
      const copy = new Date(d);
      copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
      copy.setHours(0, 0, 0, 0);
      return copy;
    };

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentMonday = getMonday(today);
    const currentWeekISO = toISO(currentMonday);

    // Group sessions by weekMondayISO
    const byWeek = new Map();
    for (const s of sessions || []) {
      if (!s?.date) continue;
      const d = new Date(`${s.date}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const wIso = toISO(getMonday(d));
      if (!byWeek.has(wIso)) byWeek.set(wIso, []);
      byWeek.get(wIso).push(s);
    }

    const countConsecutiveWeeks = (predicate) => {
      let streak = 0;
      const curDone = predicate(byWeek.get(currentWeekISO) || [], currentWeekISO);
      let cursor = curDone ? currentMonday : addDays(currentMonday, -7);
      while (true) {
        const wIso = toISO(cursor);
        if (!predicate(byWeek.get(wIso) || [], wIso)) break;
        streak += 1;
        cursor = addDays(cursor, -7);
      }
      return streak;
    };

    const activeCfg = getSplitForDate(toISO(today));
    const gymGoalWeeks = countConsecutiveWeeks((list, wIso) => {
      const cfg = getSplitForDate(wIso);
      const target = Number(cfg?.daysPerWeek || gymConfig?.daysPerWeek || 4);
      const splitObj = GYM_SPLITS[cfg?.split || gymConfig?.split] || GYM_SPLITS.ppl;
      const gymSessions = list.filter((s) => s.discipline === "gym");
      if (gymSessions.length < target) return false;

      const doneFocuses = new Set(gymSessions.map((s) => s.focus).filter(Boolean));
      if (target >= splitObj.days.length) {
        return splitObj.days.every((d) => doneFocuses.has(d));
      }
      const matched = splitObj.days.filter((d) => doneFocuses.has(d)).length;
      return matched >= target;
    });

    const activeSplit = GYM_SPLITS[activeCfg?.split || gymConfig?.split] || GYM_SPLITS.ppl;
    const splitDays = {};
    for (const dayName of activeSplit.days) {
      splitDays[dayName] = countConsecutiveWeeks((list) =>
        list.some((s) => s.discipline === "gym" && s.focus === dayName)
      );
    }

    const disciplines = {};
    for (const dKey of ["gym", "running", "swimming", "bike", "stretching", "free"]) {
      disciplines[dKey] = countConsecutiveWeeks((list) =>
        list.some((s) => s.discipline === dKey)
      );
    }

    return { gymGoalWeeks, splitDays, disciplines };
  }, [sessions, gymConfig, splitSchedule]);

  return (
    <AppContext.Provider
      value={{
        activeDate,
        setActiveDate,
        groups,
        habits,
        completions,
        sessions,
        gymConfig,
        setGymConfig,
        challenges,
        saveChallenge,
        deleteChallenge,
        exercisePrefs,
        saveExercisePrefs,
        addCustomExercise,
        removeCustomExercise,
        toggleHiddenExercise,
        splitSchedule,
        addSplitChange,
        deleteSplitChange,
        getSplitForDate,
        testDays,
        logTestDay,
        deleteTestDay,
        plannedTestWeeks,
        isDateInTestWeek,
        hasTestDayForSplitInMonth,
        testIntervalDays,
        setTestIntervalDays,
        isSplitTestDue,
        getDaysSinceLastTestForSplit,
        togglePlannedTestWeek,
        bodyWeights,
        logBodyWeight,
        deleteBodyWeight,
        detectSessionPRs,
        activeSession,
        startOrUpdateActiveSession,
        finishActiveSession,
        discardActiveSession,
        trainingStreak,
        detailedStreaks,
        increment,
        saveHabit,
        deleteHabit,
        saveGroup,
        deleteGroup,
        reorderGroups,
        logSession,
        updateSession,
        deleteSession,
        loadAll,
        resetToday,
        isOnline,
        pendingSyncCount,
        isSyncing,
        flushOfflineQueue,
        theme,
        setTheme,
        toggleTheme: () => setTheme((prev) => (prev === "light" ? "dark" : "light")),
        accentColor,
        setAccentColor,
        hoveredHabitId,
        setHoveredHabitId
      }}
    >
      {children}
    </AppContext.Provider>
  );
}