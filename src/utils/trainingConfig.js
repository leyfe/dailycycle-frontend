// src/utils/trainingConfig.js

export const FREE_EXERCISES = [
  "Liegestütze",
  "Navy Seal Liegestütze",
  "Klimmzüge",
  "Dips",
  "Kniebeugen",
  "Burpees",
  "Sit-Ups",
  "Plank",
  "Box Jumps",
  "Kettlebell Swings",
];

export const TRAINING_DISCIPLINES = {
  gym: {
    key: "gym",
    label: "Gym",
    fullLabel: "Krafttraining & Gym",
    icon: "Dumbbell",
    accent: "violet",
    badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30",
    ringColor: "#8b5cf6",
    gradFrom: "#8b5cf6",
    gradTo: "#6366f1",
    gradient: "from-violet-500/15 via-violet-500/5 to-transparent",
    btnGradient: "from-violet-500 via-indigo-500 to-violet-600 shadow-violet-500/30",
    borderActive: "border-violet-500/40",
    dotClass: "bg-violet-500",
    focusOptions: ["Ganzkörper", "Oberkörper", "Unterkörper", "Push", "Pull", "Legs", "Core"],
    defaultDuration: 60,
  },
  running: {
    key: "running",
    label: "Laufen",
    fullLabel: "Laufen & Ausdauer",
    icon: "Footprints",
    accent: "emerald",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
    ringColor: "#10b981",
    gradFrom: "#10b981",
    gradTo: "#14b8a6",
    gradient: "from-emerald-500/15 via-emerald-500/5 to-transparent",
    btnGradient: "from-emerald-500 via-teal-500 to-emerald-600 shadow-emerald-500/30",
    borderActive: "border-emerald-500/40",
    dotClass: "bg-emerald-500",
    focusOptions: ["Lockerer Lauf", "Grundlage", "Tempo / Intervall", "Langer Lauf", "Regeneration"],
    defaultDuration: 35,
    defaultDistance: 5,
  },
  swimming: {
    key: "swimming",
    label: "Schwimmen",
    fullLabel: "Schwimmen",
    icon: "Waves",
    accent: "sky",
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30",
    ringColor: "#0ea5e9",
    gradFrom: "#0ea5e9",
    gradTo: "#06b6d4",
    gradient: "from-sky-500/15 via-sky-500/5 to-transparent",
    btnGradient: "from-sky-500 via-cyan-500 to-sky-600 shadow-sky-500/30",
    borderActive: "border-sky-500/40",
    dotClass: "bg-sky-500",
    focusOptions: ["Ausdauer", "Technik", "Intervalle", "Kraul", "Brust"],
    defaultDuration: 40,
    defaultDistance: 1500, // Meter
  },
  bike: {
    key: "bike",
    label: "Bike",
    fullLabel: "Radfahren & Bike",
    icon: "Bike",
    accent: "fuchsia",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-500/30",
    ringColor: "#d946ef",
    gradFrom: "#d946ef",
    gradTo: "#a855f7",
    gradient: "from-fuchsia-500/15 via-fuchsia-500/5 to-transparent",
    btnGradient: "from-fuchsia-500 via-purple-500 to-fuchsia-600 shadow-fuchsia-500/30",
    borderActive: "border-fuchsia-500/40",
    dotClass: "bg-fuchsia-500",
    focusOptions: ["Locker", "Grundlage", "Tour", "Intervalle", "Ergometer"],
    defaultDuration: 45,
    defaultDistance: 20,
  },
  free: {
    key: "free",
    label: "Frei",
    fullLabel: "Freies Training (Freeletics, Bodyweight, …)",
    icon: "Zap",
    accent: "rose",
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30",
    ringColor: "#f43f5e",
    gradFrom: "#f43f5e",
    gradTo: "#ec4899",
    gradient: "from-rose-500/15 via-rose-500/5 to-transparent",
    btnGradient: "from-rose-500 via-pink-500 to-rose-600 shadow-rose-500/30",
    borderActive: "border-rose-500/40",
    dotClass: "bg-rose-500",
    focusOptions: ["Freeletics", "Bodyweight", "HIIT", "Urlaubs-Workout", "Challenge"],
    defaultDuration: 25,
  },
  stretching: {
    key: "stretching",
    label: "Dehnen",
    fullLabel: "Dehnen & Mobility",
    icon: "HeartPulse",
    accent: "amber",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30",
    ringColor: "#f59e0b",
    gradFrom: "#f59e0b",
    gradTo: "#f97316",
    gradient: "from-amber-500/15 via-amber-500/5 to-transparent",
    btnGradient: "from-amber-500 via-orange-500 to-amber-600 shadow-amber-500/30",
    borderActive: "border-amber-500/40",
    dotClass: "bg-amber-500",
    focusOptions: ["Ganzkörper", "Hüfte & Beine", "Rücken & Schultern", "Nacken & Brust", "Cool-Down"],
    defaultDuration: 15,
  },
};

export const DISCIPLINE_LIST = Object.values(TRAINING_DISCIPLINES);

export function inferDiscipline(habit) {
  if (habit?.discipline && TRAINING_DISCIPLINES[habit.discipline]) {
    return habit.discipline;
  }
  const nameText = `${habit?.name || ""} ${habit?.description || ""}`.toLowerCase();
  if (nameText.includes("schwimm") || nameText.includes("swim") || nameText.includes("pool")) {
    return "swimming";
  }
  if (nameText.includes("lauf") || nameText.includes("run") || nameText.includes("jog")) {
    return "running";
  }
  if (
    nameText.includes("bike") ||
    nameText.includes("rad") ||
    nameText.includes("fahrrad") ||
    nameText.includes("cycling") ||
    nameText.includes("ergometer")
  ) {
    return "bike";
  }
  if (nameText.includes("dehn") || nameText.includes("stretch") || nameText.includes("mobil") || nameText.includes("yoga")) {
    return "stretching";
  }
  const iconText = `${habit?.icon || ""}`.toLowerCase();
  if (iconText.includes("waves")) return "swimming";
  if (iconText.includes("footprints") || iconText.includes("running")) return "running";
  if (
    nameText.includes("frei") ||
    nameText.includes("free") ||
    nameText.includes("liegestütz") ||
    nameText.includes("pushup") ||
    nameText.includes("urlaub") ||
    nameText.includes("hiit") ||
    nameText.includes("bodyweight")
  ) {
    return "free";
  }
  return "gym";
}

export function getDisciplineMeta(habitOrKey) {
  const key = typeof habitOrKey === "string" ? habitOrKey : inferDiscipline(habitOrKey);
  return TRAINING_DISCIPLINES[key] || TRAINING_DISCIPLINES.gym;
}

export function formatPace(distanceKm, durationMin) {
  const d = Number(distanceKm);
  const t = Number(durationMin);
  if (!d || !t || d <= 0 || t <= 0) return null;
  const paceMin = t / d;
  const mins = Math.floor(paceMin);
  const secs = Math.round((paceMin - mins) * 60);
  const adjMins = secs === 60 ? mins + 1 : mins;
  const adjSecs = secs === 60 ? 0 : secs;
  return `${adjMins}:${String(adjSecs).padStart(2, "0")} /km`;
}

export function formatSwimPace(distanceMeters, durationMin) {
  const d = Number(distanceMeters);
  const t = Number(durationMin);
  if (!d || !t || d <= 0 || t <= 0) return null;
  const pacePer100 = t / (d / 100);
  const mins = Math.floor(pacePer100);
  const secs = Math.round((pacePer100 - mins) * 60);
  const adjMins = secs === 60 ? mins + 1 : mins;
  const adjSecs = secs === 60 ? 0 : secs;
  return `${adjMins}:${String(adjSecs).padStart(2, "0")} /100m`;
}

export function formatBikeSpeed(distanceKm, durationMin) {
  const d = Number(distanceKm);
  const t = Number(durationMin);
  if (!d || !t || d <= 0 || t <= 0) return null;
  const kmh = d / (t / 60);
  return `${kmh.toFixed(1)} km/h`;
}

export const REP_ONLY_EXERCISES = new Set([
  "klimmzüge",
  "liegestütze",
  "navy seal liegestütze",
  "sit-ups",
  "burpees",
  "plank",
]);

export function isRepOnlyExercise(name) {
  return REP_ONLY_EXERCISES.has(String(name || "").trim().toLowerCase());
}

export function formatExerciseSummary(ex) {
  if (!ex) return "";
  const repOnly = isRepOnlyExercise(ex.name);
  const list = Array.isArray(ex.setList) && ex.setList.length > 0 ? ex.setList : null;
  if (list) {
    if (list.length === 1) {
      const s = list[0];
      return `${s.reps || 0} Wdh${!repOnly && s.weight != null && s.weight !== "" ? ` @ ${s.weight}kg` : ""}`;
    }
    const allSame = list.every(
      (s) =>
        Number(s.reps) === Number(list[0].reps) &&
        (repOnly || Number(s.weight ?? -1) === Number(list[0].weight ?? -1))
    );
    if (allSame) {
      const w = list[0].weight;
      return `${list.length}×${list[0].reps}${!repOnly && w != null && w !== "" ? ` @ ${w}kg` : ""}`;
    }
    return list
      .map((s) => `${s.reps || 0}${!repOnly && s.weight != null && s.weight !== "" ? `×${s.weight}kg` : ""}`)
      .join(" / ");
  }

  const sets = Number(ex.sets || 0);
  const reps = Number(ex.reps || 0);
  const w = !repOnly && ex.weight != null && ex.weight !== "" ? ` @ ${ex.weight}kg` : "";
  if (sets === 1) return `${reps} Wdh${w}`;
  if (sets > 0 && reps > 0) return `${sets}×${reps}${w}`;
  return w.trim();
}
