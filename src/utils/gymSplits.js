// src/utils/gymSplits.js

export const GYM_SPLITS = {
  ppl: {
    key: "ppl",
    label: "Push / Pull / Legs",
    shortLabel: "PPL",
    description: "Drücken, Ziehen & Beine im Wechsel",
    days: ["Push", "Pull", "Legs"],
  },
  arnold: {
    key: "arnold",
    label: "Arnold Split",
    shortLabel: "Arnold",
    description: "Brust/Rücken, Schultern/Arme & Beine",
    days: ["Brust & Rücken", "Schultern & Arme", "Beine"],
  },
  bro: {
    key: "bro",
    label: "Bro Split",
    shortLabel: "Bro",
    description: "Eine Muskelgruppe pro Trainingstag",
    days: ["Brust", "Rücken", "Schultern", "Arme", "Beine"],
  },
  ok_uk: {
    key: "ok_uk",
    label: "Oberkörper / Unterkörper",
    shortLabel: "OK / UK",
    description: "Klassischer 2er-Split für 2–4 Tage",
    days: ["Oberkörper", "Unterkörper"],
  },
  gk: {
    key: "gk",
    label: "Ganzkörper",
    shortLabel: "GK",
    description: "Alle Hauptmuskelgruppen pro Einheit",
    days: ["Ganzkörper"],
  },
};

export const GYM_SPLIT_LIST = Object.values(GYM_SPLITS);

export const EXERCISES_BY_DAY = {
  Push: [
    "Bankdrücken",
    "Schrägbankdrücken",
    "Schulterdrücken",
    "Seitheben",
    "Dips",
    "Trizepsdrücken Kabel",
    "Butterfly",
  ],
  Pull: [
    "Klimmzüge",
    "Latzug",
    "Langhantel-Rudern",
    "Kabelrudern",
    "Face Pulls",
    "Bizeps-Curls",
    "Hammer-Curls",
  ],
  Legs: [
    "Kniebeugen",
    "Beinpresse",
    "Rumänisches Kreuzheben",
    "Beinstrecker",
    "Beinbeuger",
    "Wadenheben",
    "Ausfallschritte",
  ],
  "Brust & Rücken": [
    "Bankdrücken",
    "Schrägbankdrücken",
    "Butterfly",
    "Klimmzüge",
    "Latzug",
    "Langhantel-Rudern",
    "Kabelrudern",
  ],
  "Schultern & Arme": [
    "Schulterdrücken",
    "Seitheben",
    "Reverse Flys",
    "Bizeps-Curls",
    "Hammer-Curls",
    "French Press",
    "Trizepsdrücken Kabel",
  ],
  Brust: [
    "Bankdrücken",
    "Schrägbankdrücken",
    "Kurzhantel-Drücken",
    "Butterfly",
    "Dips",
  ],
  Rücken: [
    "Kreuzheben",
    "Klimmzüge",
    "Latzug",
    "Langhantel-Rudern",
    "Kabelrudern",
    "Face Pulls",
  ],
  Schultern: [
    "Schulterdrücken",
    "Arnold Press",
    "Seitheben",
    "Frontheben",
    "Reverse Flys",
  ],
  Arme: [
    "Langhantel-Curls",
    "Hammer-Curls",
    "Preacher Curls",
    "Trizepsdrücken Kabel",
    "French Press",
    "Dips",
  ],
  Beine: [
    "Kniebeugen",
    "Beinpresse",
    "Rumänisches Kreuzheben",
    "Beinstrecker",
    "Beinbeuger",
    "Wadenheben",
  ],
  Oberkörper: [
    "Bankdrücken",
    "Langhantel-Rudern",
    "Schulterdrücken",
    "Latzug",
    "Seitheben",
    "Bizeps-Curls",
    "Trizepsdrücken Kabel",
  ],
  Unterkörper: [
    "Kniebeugen",
    "Rumänisches Kreuzheben",
    "Beinpresse",
    "Beinstrecker",
    "Beinbeuger",
    "Wadenheben",
    "Bauchpresse",
  ],
  Ganzkörper: [
    "Kniebeugen",
    "Bankdrücken",
    "Langhantel-Rudern",
    "Schulterdrücken",
    "Rumänisches Kreuzheben",
    "Latzug",
    "Plank",
  ],
  "Core & Bauch": [
    "Plank",
    "Beinheben hängend",
    "Crunches Kabel",
    "Russian Twist",
    "Ab-Wheel",
  ],
};

export const BONUS_GYM_SUGGESTIONS = [
  "Oberkörper",
  "Unterkörper",
  "Core & Bauch",
  "Arme",
  "Ganzkörper",
];

export function getExercisesForDay(dayName) {
  return EXERCISES_BY_DAY[dayName] || EXERCISES_BY_DAY.Ganzkörper;
}

export function getNextSplitDay(splitKey, sessions = []) {
  const split = GYM_SPLITS[splitKey] || GYM_SPLITS.ppl;
  const gymSessions = (sessions || [])
    .filter((s) => s.discipline === "gym")
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(a.createdAt || a.id) < String(b.createdAt || b.id) ? 1 : -1;
    });

  const lastFocus = gymSessions[0]?.focus;
  if (!lastFocus) return split.days[0];
  const idx = split.days.indexOf(lastFocus);
  if (idx === -1) return split.days[0];
  return split.days[(idx + 1) % split.days.length];
}
