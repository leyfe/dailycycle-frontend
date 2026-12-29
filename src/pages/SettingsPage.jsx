// src/pages/SettingsPage.jsx
import React, { useContext, useRef, useState } from "react";
import {
  Button,
  Switch,
  Card,
  CardBody,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
} from "@nextui-org/react";
import { toast } from "react-hot-toast";
import {
  Palette,
  Moon,
  Sun,
  LogOut,
  Dumbbell,
  Download,
  Upload,
  Database,
  CheckCircle2,
  User,
  Sliders,
  CalendarRange,
  FolderPlus,
  Plus,
  Trash2,
  Pencil,
  ChevronUp,
  ChevronDown,
  Check,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "@/context/AuthContext";
import { lsGet, lsSet } from "../components";
import { AppContext } from "@/context/AppContext";
import Background from "../components/ui/Background.jsx";
import BottomNav from "../components/layout/BottomNav.jsx";
import HabitIntensityModal from "../components/habits/HabitIntensityModal.jsx";
import { GYM_SPLIT_LIST } from "@/utils/gymSplits";
import { inferDiscipline } from "@/utils/trainingConfig";
import { showConfirmToast } from "@/utils/confirmToast";

export default function SettingsPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [showQuickLog, setShowQuickLog] = useState(false);
  const { user, logout } = useContext(AuthContext);
  const {
    theme,
    setTheme,
    gymConfig,
    setGymConfig,
    habits,
    sessions,
    activeSession,
    completions,
    testDays,
    splitSchedule,
    groups,
    saveGroup,
    deleteGroup,
    reorderGroups,
    saveHabit,
    exercisePrefs,
    saveExercisePrefs,
    addCustomExercise,
    removeCustomExercise,
  } = useContext(AppContext);

  const ungroupedRoutines = (habits || []).filter((h) => {
    if (h.type === "bad") return false;
    const EXCLUDED = /^(lesen|learn|no sm|no a|upper body|brust|arme|leg|pushup|situp|pullup)/i;
    if (EXCLUDED.test((h.name || "").trim())) return false;
    const disc = inferDiscipline(h);
    if (
      disc !== "running" &&
      disc !== "swimming" &&
      disc !== "stretching" &&
      disc !== "free"
    )
      return false;
    return !(groups || []).some((g) => String(g.id) === String(h.group_id));
  });
  const hasFallbackGroup =
    ungroupedRoutines.length > 0 &&
    !(groups || []).some((g) => g.name === "Ausdauer & Mobility");

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showGymDaysPicker, setShowGymDaysPicker] = useState(false);
  const [showDefaultSetsPicker, setShowDefaultSetsPicker] = useState(false);
  const [showTestIntervalPicker, setShowTestIntervalPicker] = useState(false);
  const [showQuickLimitPicker, setShowQuickLimitPicker] = useState(false);
  const [showExercisesEditor, setShowExercisesEditor] = useState(false);
  const [exerciseDiscTab, setExerciseDiscTab] = useState("gym");
  const [newCustomExercise, setNewCustomExercise] = useState("");
  const [groupModalDraft, setGroupModalDraft] = useState({
    id: null,
    name: "",
    color: "#6366f1",
    sort_order: 0,
  });

  const openNewGroupModal = () => {
    setGroupModalDraft({
      id: null,
      name: "",
      color: "#6366f1",
      sort_order: groups?.length || 0,
    });
    setShowGroupModal(true);
  };

  const openEditGroupModal = (g, idx) => {
    setGroupModalDraft({
      id: g.id,
      name: g.name || "",
      color: g.color || "#6366f1",
      sort_order: g.sort_order ?? idx,
    });
    setShowGroupModal(true);
  };

  const [prefs, setPrefs] = useState(() =>
    lsGet("dailycycle.prefs", {
      defaultSets: 3,
      testReminderDays: 30,
    })
  );

  const updatePref = (key, val) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      lsSet("dailycycle.prefs", next);
      return next;
    });
    toast.success("Einstellung gespeichert");
  };

  const handleExport = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      gymConfig,
      splitSchedule,
      prefs,
      habits,
      sessions,
      testDays,
      completions,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dailycycle-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup heruntergeladen");
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || "{}"));
        if (data.gymConfig) lsSet("dailycycle.gymConfig", data.gymConfig);
        if (data.splitSchedule) lsSet("dailycycle.splitSchedule", data.splitSchedule);
        if (data.prefs) lsSet("dailycycle.prefs", data.prefs);
        if (Array.isArray(data.sessions)) lsSet("dailycycle.sessions", data.sessions);
        if (Array.isArray(data.testDays)) lsSet("dailycycle.testDays", data.testDays);
        if (Array.isArray(data.habits)) lsSet("dailycycle.habits", data.habits);
        if (data.completions) lsSet("dailycycle.completions", data.completions);
        toast.success("Backup wiederhergestellt – lade neu…");
        setTimeout(() => window.location.reload(), 600);
      } catch {
        toast.error("Ungültige Backup-Datei");
      }
    };
    reader.readAsText(file);
  };

  const executeClearCache = async () => {
    [
      "dailycycle.completions",
      "dailycycle.sessions",
      "dailycycle.habits",
      "dailycycle.groups",
      "dailycycle.splitSchedule",
      "dailycycle.testDays",
      "dailycycle.bodyWeights",
      "dailycycle.plannedTestWeeks",
    ].forEach((k) => localStorage.removeItem(k));

    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {}

    toast.success("Cache geleert – Hard-Refresh…");
    setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set("_cb", String(Date.now()));
      window.location.replace(url.toString());
    }, 350);
  };

  const handleClearCache = () => {
    showConfirmToast({
      id: "clear-cache-confirm",
      title: "Cache leeren & Hard-Refresh?",
      description: "Lokale Zwischenspeicher werden geleert und die App neu geladen.",
      confirmLabel: "Jetzt leeren",
      tone: "primary",
      onConfirm: executeClearCache,
    });
  };

  const handleLogout = () => {
    showConfirmToast({
      id: "logout-confirm",
      title: "Wirklich abmelden?",
      description: "Du musst dich danach erneut einloggen.",
      confirmLabel: "Abmelden",
      tone: "danger",
      onConfirm: () => {
        logout();
        navigate("/");
      },
    });
  };

  return (
    <div
      className={`min-h-screen transition-colors ${
        activeSession
          ? "pb-[calc(10.5rem+env(safe-area-inset-bottom))]"
          : "pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {/* Background is rendered persistently in App.jsx */}

      <main className="mx-auto max-w-3xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))] space-y-4">
        <header className="sticky top-[max(0.5rem,env(safe-area-inset-top))] z-30 rounded-2xl px-3.5 py-2.5 backdrop-blur-2xl bg-white/60 dark:bg-neutral-900/55 border border-white/50 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/30">
          <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
            Setup
          </h1>
          <Button
            size="sm"
            variant="flat"
            radius="full"
            startContent={<CalendarRange size={14} />}
            onPress={() => navigate("/calendar")}
            className="text-xs font-semibold"
          >
            Split planen
          </Button>
          </div>
        </header>

        {/* Gym Split & Wochenziel */}
        <Card className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-500 shrink-0">
                <Dumbbell size={17} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Aktiver Gym Split
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Standard-Split & Trainingstage pro Woche
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              {GYM_SPLIT_LIST.map((s) => {
                const active = (gymConfig?.split || "ppl") === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      setGymConfig({ split: s.key });
                      toast.success(`Split: ${s.label}`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${
                      active
                        ? "bg-indigo-500/15 border-indigo-500/40 text-slate-900 dark:text-white"
                        : "bg-slate-100/60 dark:bg-neutral-800/40 border-transparent hover:bg-slate-100 dark:hover:bg-neutral-800/70 text-slate-600 dark:text-neutral-300"
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-sm">{s.label}</div>
                      <div className="text-[11px] opacity-75">{s.days.join(" → ")}</div>
                    </div>
                    {active && <CheckCircle2 size={17} className="text-indigo-500 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setShowGymDaysPicker((v) => !v)}
                className="w-full flex items-center justify-between py-1 text-left"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Gym-Tage pro Woche
                </span>
                <span className="inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
                  {gymConfig?.daysPerWeek || 4}x
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showGymDaysPicker ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showGymDaysPicker && (
                <div className="grid grid-cols-7 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setGymConfig({ daysPerWeek: n });
                        setShowGymDaysPicker(false);
                        toast.success(`Wochenziel: ${n}x Gym`);
                      }}
                      className={`h-9 rounded-xl text-xs font-bold border transition-all ${
                        (gymConfig?.daysPerWeek || 4) === n
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm shadow-indigo-500/25"
                          : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      {n}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowQuickLimitPicker((v) => !v)}
                className="w-full flex items-center justify-between py-0.5 text-left"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Schnellwahl-Chips (Top-Übungen)
                </span>
                <span className="inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
                  {(exercisePrefs?.quickLimit ?? 6) === 0
                    ? "Alle"
                    : exercisePrefs?.quickLimit ?? 6}
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showQuickLimitPicker ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showQuickLimitPicker && (
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { label: "4", val: 4 },
                    { label: "6", val: 6 },
                    { label: "8", val: 8 },
                    { label: "10", val: 10 },
                    { label: "Alle", val: 0 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        saveExercisePrefs((prev) => ({ ...prev, quickLimit: opt.val }));
                        setShowQuickLimitPicker(false);
                      }}
                      className={`h-9 rounded-xl text-xs font-bold border transition-all ${
                        (exercisePrefs?.quickLimit ?? 6) === opt.val
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm shadow-indigo-500/25"
                          : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-200/60 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setShowExercisesEditor((v) => !v)}
                className="w-full flex items-center justify-between py-1 text-left"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Eigene Übungen verwalten
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-500">
                  {(exercisePrefs?.custom?.gym?.length || 0) +
                    (exercisePrefs?.custom?.free?.length || 0)}{" "}
                  gespeichert
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showExercisesEditor ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showExercisesEditor && (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { key: "gym", label: "Gym" },
                      { key: "free", label: "Freies Training" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setExerciseDiscTab(t.key)}
                        className={`h-8 rounded-xl text-xs font-semibold border transition-all ${
                          exerciseDiscTab === t.key
                            ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-600 dark:text-indigo-300"
                            : "bg-slate-100 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-500"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-1.5">
                    <Input
                      size="sm"
                      variant="bordered"
                      placeholder="Neue Übung hinzufügen…"
                      value={newCustomExercise}
                      onValueChange={setNewCustomExercise}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (newCustomExercise.trim()) {
                            addCustomExercise(exerciseDiscTab, newCustomExercise);
                            setNewCustomExercise("");
                          }
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      color="secondary"
                      onPress={() => {
                        if (newCustomExercise.trim()) {
                          addCustomExercise(exerciseDiscTab, newCustomExercise);
                          setNewCustomExercise("");
                        }
                      }}
                    >
                      +
                    </Button>
                  </div>

                  {(exercisePrefs?.custom?.[exerciseDiscTab] || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Noch keine eigenen Übungen gespeichert. Neue Übungen aus dem Training erscheinen automatisch hier.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(exercisePrefs?.custom?.[exerciseDiscTab] || []).map((exName) => (
                        <span
                          key={exName}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-neutral-700"
                        >
                          {exName}
                          <button
                            type="button"
                            onClick={() => removeCustomExercise(exerciseDiscTab, exName)}
                            aria-label={`${exName} entfernen`}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardBody>
        </Card>

        {/* Routine-Gruppen */}
        <Card className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500 shrink-0">
                  <FolderPlus size={17} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Routine-Gruppen
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Kategorien für deine Wochenroutinen
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="flat"
                radius="full"
                startContent={<Plus size={14} />}
                onPress={openNewGroupModal}
                className="text-xs font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 shrink-0"
              >
                Gruppe
              </Button>
            </div>

            {(Array.isArray(groups) && groups.length > 0 || hasFallbackGroup) && (
              <div className="divide-y divide-slate-200/60 dark:divide-neutral-800/80 pt-1">
                {hasFallbackGroup && (
                  <div className="py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: "#6366f1" }}
                          />
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            Ausdauer &amp; Mobility
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400">
                            Standard
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 pl-4 truncate">
                          {ungroupedRoutines.map((h) => h.name).join(" · ")}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Gruppe Ausdauer & Mobility bearbeiten"
                        onClick={() => {
                          setGroupModalDraft({
                            id: null,
                            name: "Ausdauer & Mobility",
                            color: "#6366f1",
                            sort_order: groups?.length || 0,
                            assignUngrouped: true,
                          });
                          setShowGroupModal(true);
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-indigo-500 shrink-0"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </div>
                )}
                {(groups || []).map((g, idx) => {
                  const assignedHabits = (habits || []).filter(
                    (h) => String(h.group_id) === String(g.id)
                  );
                  const moveGroup = (dir) => {
                    const targetIdx = idx + dir;
                    if (targetIdx < 0 || targetIdx >= groups.length) return;
                    const copy = [...groups];
                    const [moved] = copy.splice(idx, 1);
                    copy.splice(targetIdx, 0, moved);
                    reorderGroups(copy);
                  };

                  return (
                    <div key={g.id} className="py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: g.color || "#6366f1" }}
                            />
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {g.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 pl-4 truncate">
                            {assignedHabits.length > 0
                              ? assignedHabits.map((h) => h.name).join(" · ")
                              : "Keine Routinen zugeordnet"}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label="Nach oben"
                            onClick={() => moveGroup(-1)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 disabled:opacity-25"
                          >
                            <ChevronUp size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === groups.length - 1}
                            aria-label="Nach unten"
                            onClick={() => moveGroup(1)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 disabled:opacity-25"
                          >
                            <ChevronDown size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Gruppe ${g.name} bearbeiten`}
                            onClick={() => openEditGroupModal(g, idx)}
                            className="p-1 rounded-lg text-slate-400 hover:text-indigo-500"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Gruppe ${g.name} löschen`}
                            onClick={() => deleteGroup(g.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Trainings-Präferenzen */}
        <Card className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-violet-500/15 text-violet-500 shrink-0">
                <Sliders size={17} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Trainings-Präferenzen
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Vorgaben für schnelles Loggen
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowDefaultSetsPicker((v) => !v)}
                className="w-full flex items-center justify-between py-0.5 text-left"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Standard-Sätze (Gym)
                </span>
                <span className="inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
                  {prefs.defaultSets}
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showDefaultSetsPicker ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showDefaultSetsPicker && (
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        updatePref("defaultSets", n);
                        setShowDefaultSetsPicker(false);
                      }}
                      className={`h-9 rounded-xl text-xs font-bold border transition-all ${
                        prefs.defaultSets === n
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm shadow-indigo-500/25"
                          : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowTestIntervalPicker((v) => !v)}
                className="w-full flex items-center justify-between py-0.5 text-left"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Testwoche-Intervall
                </span>
                <span className="inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
                  {prefs.testReminderDays === 0 ? "Aus" : `${prefs.testReminderDays}d`}
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showTestIntervalPicker ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showTestIntervalPicker && (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: "30d", val: 30 },
                    { label: "60d", val: 60 },
                    { label: "Aus", val: 0 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        updatePref("testReminderDays", opt.val);
                        setShowTestIntervalPicker(false);
                      }}
                      className={`h-9 rounded-xl text-xs font-bold border transition-all ${
                        prefs.testReminderDays === opt.val
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm shadow-indigo-500/25"
                          : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowQuickLimitPicker((v) => !v)}
                className="w-full flex items-center justify-between py-0.5 text-left"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Schnellwahl-Chips (Top-Übungen)
                </span>
                <span className="inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
                  {(exercisePrefs?.quickLimit ?? 6) === 0
                    ? "Alle"
                    : exercisePrefs?.quickLimit ?? 6}
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showQuickLimitPicker ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showQuickLimitPicker && (
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { label: "4", val: 4 },
                    { label: "6", val: 6 },
                    { label: "8", val: 8 },
                    { label: "10", val: 10 },
                    { label: "Alle", val: 0 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        saveExercisePrefs((prev) => ({ ...prev, quickLimit: opt.val }));
                        setShowQuickLimitPicker(false);
                      }}
                      className={`h-9 rounded-xl text-xs font-bold border transition-all ${
                        (exercisePrefs?.quickLimit ?? 6) === opt.val
                          ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm shadow-indigo-500/25"
                          : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-200/60 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setShowExercisesEditor((v) => !v)}
                className="w-full flex items-center justify-between py-1 text-left"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Eigene Übungen verwalten
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-500">
                  {(exercisePrefs?.custom?.gym?.length || 0) +
                    (exercisePrefs?.custom?.free?.length || 0)}{" "}
                  gespeichert
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showExercisesEditor ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {showExercisesEditor && (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { key: "gym", label: "Gym" },
                      { key: "free", label: "Freies Training" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setExerciseDiscTab(t.key)}
                        className={`h-8 rounded-xl text-xs font-semibold border transition-all ${
                          exerciseDiscTab === t.key
                            ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-600 dark:text-indigo-300"
                            : "bg-slate-100 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-500"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-1.5">
                    <Input
                      size="sm"
                      variant="bordered"
                      placeholder="Neue Übung hinzufügen…"
                      value={newCustomExercise}
                      onValueChange={setNewCustomExercise}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (newCustomExercise.trim()) {
                            addCustomExercise(exerciseDiscTab, newCustomExercise);
                            setNewCustomExercise("");
                          }
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      color="secondary"
                      onPress={() => {
                        if (newCustomExercise.trim()) {
                          addCustomExercise(exerciseDiscTab, newCustomExercise);
                          setNewCustomExercise("");
                        }
                      }}
                    >
                      +
                    </Button>
                  </div>

                  {(exercisePrefs?.custom?.[exerciseDiscTab] || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Noch keine eigenen Übungen gespeichert. Neue Übungen aus dem Training erscheinen automatisch hier.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(exercisePrefs?.custom?.[exerciseDiscTab] || []).map((exName) => (
                        <span
                          key={exName}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-neutral-700"
                        >
                          {exName}
                          <button
                            type="button"
                            onClick={() => removeCustomExercise(exerciseDiscTab, exName)}
                            aria-label={`${exName} entfernen`}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardBody>
        </Card>

        {/* Erscheinungsbild */}
        <Card className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-500">
                <Palette size={17} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Dark Mode
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Dunkles Design für Gym & Abend
                </p>
              </div>
            </div>
            <Switch
              isSelected={theme === "dark"}
              onValueChange={(isDark) => setTheme(isDark ? "dark" : "light")}
              color="secondary"
              startContent={<Sun size={14} />}
              endContent={<Moon size={14} />}
            />
          </CardBody>
        </Card>

        {/* Daten & Backup */}
        <Card className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-sky-500/15 text-sky-500">
                <Database size={17} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Daten & Backup
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  {sessions?.length || 0} Einheiten · {testDays?.length || 0} Testtage
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="flat"
                className="bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-semibold"
                startContent={<Download size={14} />}
                onPress={handleExport}
              >
                Export (JSON)
              </Button>
              <Button
                size="sm"
                variant="flat"
                startContent={<Upload size={14} />}
                onPress={() => fileInputRef.current?.click()}
              >
                Import
              </Button>
              <Button
                size="sm"
                color="danger"
                variant="flat"
                onPress={handleClearCache}
              >
                Cache leeren
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImport}
              />
            </div>
          </CardBody>
        </Card>

        {/* Account & Logout */}
        <Card className="backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25">
          <CardBody className="p-4 flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-slate-200/70 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 shrink-0">
                <User size={17} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {user?.email || "Angemeldet"}
                </div>
                <div className="text-xs text-slate-500 dark:text-neutral-400">
                  Account
                </div>
              </div>
            </div>

            <Button
              color="danger"
              variant="flat"
              size="sm"
              startContent={<LogOut size={15} />}
              onPress={handleLogout}
              className="shrink-0"
            >
              Logout
            </Button>
          </CardBody>
        </Card>
      </main>

      {/* BottomNav is rendered persistently in App.jsx */}

      <HabitIntensityModal
        isOpen={showQuickLog}
        habit={null}
        onClose={() => setShowQuickLog(false)}
      />

      {/* Modal-Layer für Routine-Gruppe anlegen / bearbeiten */}
      <Modal
        isOpen={showGroupModal}
        onOpenChange={setShowGroupModal}
        placement="bottom-center"
        backdrop="blur"
        className="max-w-full sm:max-w-md m-0 sm:m-auto"
      >
        <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl">
          {(closeModal) => (
            <>
              <ModalHeader className="text-base font-bold text-slate-900 dark:text-white px-4 pt-4 pb-2">
                {groupModalDraft.id ? "Gruppe bearbeiten" : "Neue Gruppe"}
              </ModalHeader>
              <ModalBody className="space-y-4 px-4 pt-1">
                <Input
                  label="Gruppenname"
                  placeholder="z. B. Cardio, Mobility"
                  value={groupModalDraft.name}
                  onValueChange={(v) =>
                    setGroupModalDraft((d) => ({ ...d, name: v }))
                  }
                  variant="bordered"
                  size="sm"
                  autoFocus
                />
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                    Farbe
                  </span>
                  <div className="flex items-center gap-2.5">
                    {["#6366f1", "#8b5cf6", "#0ea5e9", "#10b981", "#f59e0b", "#f43f5e"].map((col) => (
                      <button
                        key={col}
                        type="button"
                        aria-label={`Farbe ${col}`}
                        onClick={() =>
                          setGroupModalDraft((d) => ({ ...d, color: col }))
                        }
                        className={`w-7 h-7 rounded-full transition-transform ${
                          groupModalDraft.color === col
                            ? "scale-115 ring-2 ring-offset-2 ring-slate-400 dark:ring-offset-neutral-900"
                            : "opacity-75 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>
              </ModalBody>
              <ModalFooter className="flex items-center justify-end gap-2 px-4 pb-5">
                <Button variant="light" onPress={closeModal}>
                  Abbrechen
                </Button>
                <Button
                  className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold"
                  onPress={async () => {
                    if (!groupModalDraft.name.trim()) return;
                    const assign = !!groupModalDraft.assignUngrouped;
                    const created = await saveGroup(groupModalDraft);
                    if (assign && created?.id) {
                      for (const h of ungroupedRoutines) {
                        await saveHabit({ ...h, group_id: created.id });
                      }
                    }
                    closeModal();
                  }}
                >
                  {groupModalDraft.id ? "Speichern" : "Anlegen"}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
