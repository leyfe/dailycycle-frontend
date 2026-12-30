import { addDays, toISO } from "../components";

export function computeChallengeProgress(challenges = [], sessions = []) {
  const now = new Date();
  const todayISO = toISO(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const monthStartISO = toISO(monthStart);
  const monthEndISO = toISO(monthEnd);

  const dayOfWeek = (now.getDay() + 6) % 7;
  const weekStart = addDays(now, -dayOfWeek);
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
    const startISO = ch.period === "week" ? weekStartISO : monthStartISO;
    const endISO = ch.period === "week" ? weekEndISO : monthEndISO;
    const totalDays = ch.period === "week" ? 7 : monthEnd.getDate();
    const elapsedDays = ch.period === "week" ? dayOfWeek + 1 : now.getDate();
    const remainingDays = Math.max(0, totalDays - elapsedDays);

    const byDay = new Map();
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
        byDay.set(s.date, (byDay.get(s.date) || 0) + val);
      }
    }

    const target = Math.max(1, Number(ch.target || 1));
    const uLabel = unitLabel(ch.unit);

    if (ch.mode === "daily") {
      const todayVal = Number((byDay.get(todayISO) || 0).toFixed(1));
      let daysHit = 0;
      for (const v of byDay.values()) {
        if (v >= target) daysHit += 1;
      }
      const pct = Math.min(
        100,
        Math.round((daysHit / Math.max(1, elapsedDays)) * 100)
      );
      return {
        ...ch,
        uLabel,
        current: daysHit,
        targetCount: elapsedDays,
        todayVal,
        todayDone: todayVal >= target,
        pct,
        achieved: daysHit >= totalDays,
        statusText:
          todayVal >= target
            ? `Heute geschafft (${todayVal}/${target} ${uLabel})`
            : `Heute: ${todayVal}/${target} ${uLabel}`,
      };
    }

    let totalCurrent = 0;
    for (const v of byDay.values()) totalCurrent += v;
    totalCurrent = Number(totalCurrent.toFixed(1));
    const pct = Math.min(100, Math.round((totalCurrent / target) * 100));
    const achieved = totalCurrent >= target;
    const expectedByNow = (target / totalDays) * elapsedDays;
    const perDayNeeded =
      remainingDays > 0
        ? Math.ceil((target - totalCurrent) / remainingDays)
        : Math.ceil(target - totalCurrent);

    return {
      ...ch,
      uLabel,
      current: totalCurrent,
      pct,
      achieved,
      statusText: achieved
        ? "Geschafft!"
        : totalCurrent >= expectedByNow
        ? "Gut im Plan"
        : `Noch ~${Math.max(1, perDayNeeded)} ${uLabel}/Tag`,
    };
  });
}
