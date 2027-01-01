import { addDays, toISO } from "../components";

function parseLocalDate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatShortDE(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? `${m[3]}.${m[2]}.` : iso;
}

export function computeChallengeProgress(challenges = [], sessions = []) {
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayISO = toISO(todayMid);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const monthStartISO = toISO(monthStart);
  const monthEndISO = toISO(monthEnd);

  const dayOfWeek = (now.getDay() + 6) % 7;
  const weekStart = addDays(todayMid, -dayOfWeek);
  const weekEnd = addDays(weekStart, 6);
  const weekStartISO = toISO(weekStart);
  const weekEndISO = toISO(weekEnd);

  const unitLabel = (u) =>
    u === "km"
      ? "km"
      : u === "minutes"
      ? "Min"
      : u === "sessions"
      ? "Einh."
      : "Wdh";

  return (challenges || []).map((ch) => {
    const defaultStart = ch.period === "week" ? weekStartISO : monthStartISO;
    const defaultEnd = ch.period === "week" ? weekEndISO : monthEndISO;

    const startISO = ch.startDate || defaultStart;
    const endISO = ch.endDate && ch.endDate >= startISO ? ch.endDate : defaultEnd;

    const startD = parseLocalDate(startISO) || monthStart;
    const endD = parseLocalDate(endISO) || monthEnd;
    const totalDays = Math.max(
      1,
      Math.round((endD.getTime() - startD.getTime()) / 86400000) + 1
    );

    let elapsedDays = 0;
    if (todayISO < startISO) {
      elapsedDays = 0;
    } else if (todayISO > endISO) {
      elapsedDays = totalDays;
    } else {
      elapsedDays = Math.max(
        1,
        Math.round((todayMid.getTime() - startD.getTime()) / 86400000) + 1
      );
    }
    const remainingDays = Math.max(0, totalDays - elapsedDays);

    const byDay = new Map();
    let bestSingle = 0;
    for (const s of sessions || []) {
      if (!s?.date || s.date < startISO || s.date > endISO) continue;
      let val = 0;
      if (ch.exerciseName) {
        const targetEx = ch.exerciseName.trim().toLowerCase();
        for (const ex of s.exercises || []) {
          if (String(ex?.name || "").trim().toLowerCase() !== targetEx) continue;
          if (Array.isArray(ex.setList) && ex.setList.length > 0) {
            val += ex.setList.reduce((acc, st) => acc + Number(st.reps || 0), 0);
          } else {
            val += Number(ex.sets || 1) * Number(ex.reps || 0);
          }
        }
      } else if (!ch.discipline || s.discipline === ch.discipline) {
        if (ch.unit === "km") val = Number(s.distance || 0);
        else if (ch.unit === "minutes") val = Number(s.duration || 0);
        else val = 1;
      }
      if (val > 0) {
        if (val > bestSingle) bestSingle = val;
        byDay.set(s.date, (byDay.get(s.date) || 0) + val);
      }
    }

    const target = Math.max(1, Number(ch.target || 1));
    const uLabel = unitLabel(ch.unit);

    if (ch.mode === "single") {
      const current = Number(bestSingle.toFixed(1));
      const pct = Math.min(100, Math.round((current / target) * 100));
      const achieved = current >= target;
      let statusText = achieved
        ? "Geschafft!"
        : todayISO < startISO
        ? `Startet am ${formatShortDE(startISO)}`
        : todayISO > endISO
        ? `Beendet (${current}/${target} ${uLabel})`
        : current > 0
        ? `Bester Versuch: ${current}/${target} ${uLabel}`
        : `Ziel: ${target} ${uLabel} am Stück`;

      return {
        ...ch,
        startISO,
        endISO,
        byDay: Object.fromEntries(byDay),
        uLabel,
        current,
        pct,
        achieved,
        statusText,
      };
    }

    if (ch.mode === "daily") {
      const todayVal = Number((byDay.get(todayISO) || 0).toFixed(1));
      let daysHit = 0;
      for (const v of byDay.values()) {
        if (v >= target) daysHit += 1;
      }
      const pct =
        elapsedDays > 0
          ? Math.min(100, Math.round((daysHit / elapsedDays) * 100))
          : 0;

      let statusText =
        todayVal >= target
          ? `Heute geschafft (${todayVal}/${target} ${uLabel})`
          : `Heute: ${todayVal}/${target} ${uLabel}`;
      if (todayISO < startISO) {
        statusText = `Startet am ${formatShortDE(startISO)}`;
      } else if (todayISO > endISO) {
        statusText =
          daysHit >= totalDays
            ? "Geschafft!"
            : `${daysHit}/${totalDays} Tage geschafft`;
      }

      return {
        ...ch,
        startISO,
        endISO,
        byDay: Object.fromEntries(byDay),
        uLabel,
        current: daysHit,
        targetCount: Math.max(1, elapsedDays),
        todayVal,
        todayDone: todayVal >= target,
        pct,
        achieved: daysHit >= totalDays,
        statusText,
      };
    }

    let totalCurrent = 0;
    for (const v of byDay.values()) totalCurrent += v;
    totalCurrent = Number(totalCurrent.toFixed(1));
    const pct = Math.min(100, Math.round((totalCurrent / target) * 100));
    const achieved = totalCurrent >= target;
    const remaining = Number(Math.max(0, target - totalCurrent).toFixed(1));
    const daysLeft =
      todayISO < startISO
        ? totalDays
        : todayISO > endISO
        ? 0
        : Math.max(1, totalDays - elapsedDays + 1);

    const perDayNeeded =
      daysLeft > 0
        ? ch.unit === "km"
          ? Number((remaining / daysLeft).toFixed(1))
          : Math.ceil(remaining / daysLeft)
        : remaining;

    let statusText = achieved
      ? "Geschafft!"
      : todayISO < startISO
      ? `Startet am ${formatShortDE(startISO)}`
      : todayISO > endISO
      ? `Beendet (${totalCurrent}/${target} ${uLabel})`
      : `Noch ${remaining} ${uLabel} · Ø ${perDayNeeded}/Tag`;

    return {
      ...ch,
      startISO,
      endISO,
      byDay: Object.fromEntries(byDay),
      uLabel,
      current: totalCurrent,
      pct,
      achieved,
      statusText,
    };
  });
}
