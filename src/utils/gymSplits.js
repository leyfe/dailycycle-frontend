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
    "Beinbeuger sitzend",
    "Beinbeuger liegend",
    "Wadenheben sitzend",
    "Wadenheben liegend",
    "Ausfallschritte",
  ],
  "Brust & Rücken": [
    "Bankdrücken",
    "Schrägbankdrücken",
    "Brustpresse (Decline)",
    "Butterfly",
    "Klimmzüge",
    "Latzug",
    "Latzugmaschine",
    "Langhantel-Rudern",
    "Kabelrudern",
    "Rudermaschine",
    "Oberer Rücken Maschine",
  ],
  "Schultern & Arme": [
    "Schulterdrücken",
    "Schulterdrücken Maschine",
    "Seitheben",
    "Seitheben Kabelzug",
    "Reverse Flys",
    "Bizeps-Curls",
    "Bizeps Langhantel",
    "Bizeps Kabelzug",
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
    "Beinbeuger sitzend",
    "Beinbeuger liegend",
    "Abduktoren Maschine",
    "Adduktoren Maschine",
    "Wadenheben sitzend",
    "Wadenheben liegend",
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
    "Beinbeuger sitzend",
    "Beinbeuger liegend",
    "Wadenheben sitzend",
    "Wadenheben liegend",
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

  if (gymSessions.length === 0) return split.days[0];

  // Den Split-Tag empfehlen, der am längsten nicht mehr trainiert wurde
  let bestDay = split.days[0];
  let bestAge = -1;

  for (const day of split.days) {
    const target = day.toLowerCase();
    const recencyIdx = gymSessions.findIndex(
      (s) => String(s.focus || "").trim().toLowerCase() === target
    );
    const age = recencyIdx === -1 ? Infinity : recencyIdx;
    if (age > bestAge) {
      bestAge = age;
      bestDay = day;
    }
  }

  return bestDay;
}
