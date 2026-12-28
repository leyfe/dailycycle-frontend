// src/components/habits/HabitCard.jsx
import React, { useRef, useState, useEffect, useContext, useMemo } from "react";
import {
  Card,
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
} from "@nextui-org/react";
import {
  Check,
  Edit3,
  Trash2,
  MoreVertical,
  Plus,
  X,
  Activity
} from "lucide-react";
import * as Icons from "lucide-react";
import { CustomIcons } from "../../icons/CustomIcons.jsx";
import { toast } from "react-hot-toast";
import HabitIntensityModal from "./HabitIntensityModal";
import { AppContext } from "../../context/AppContext";
import ButtonConfetti from "./ButtonConfetti";
import StreakBadge from "./StreakBadge";
import { toISO, addDays, calculateStreak, periodCount, limitFor, weekIsoList} from "@/utils/habitUtils"; 
import { getLinkedGroup, isAnyOfGroupDone } from "@/utils/habitLinks";
import { getDisciplineMeta, formatPace, formatSwimPace } from "@/utils/trainingConfig";


/* ------------------------------- Hauptkomponente ------------------------------- */

export default function HabitCard({
  habit,
  activeDate,
  increment,
  onEditRequest,
  onDeleteRequest,
  onResetTodayRequest,
  completions,
  groupColor = "slate",
  isPreview = false,
  onQuickAction = null,
  hideMenu = false,
  streakOverride = null,
}) {
  const { habits: allHabits, sessions } = useContext(AppContext);

  const isBadHabit = habit.type === "bad";
  const [localCompletions, setLocalCompletions] = useState(completions);

  // Eigene Metriken (für Anzeige und Ring)
  const ownLimit = limitFor(habit);
  const ownCount = periodCount(habit, activeDate, localCompletions);
  const [streak, setStreak] = useState(0);
  const [isLocalUpdate, setIsLocalUpdate] = useState(false);

  const disciplineMeta = getDisciplineMeta(habit);
  const todayISO = toISO(activeDate);
  const todaySession = useMemo(() => {
    return (sessions || []).find((s) => {
      if (s.date !== todayISO) return false;
      if (habit.id === "__gym_routine__") return s.discipline === "gym";
      return String(s.habit_id) === String(habit.id);
    });
  }, [sessions, habit.id, todayISO]);

// 🔄 Wenn globale Completions sich ändern (z. B. Reset), übernehmen
useEffect(() => {
  if (!isLocalUpdate) {
    setLocalCompletions(completions);
    setStreak(calculateStreak(habit, completions, activeDate));
  } else {
    const t = setTimeout(() => setIsLocalUpdate(false), 300);
    return () => clearTimeout(t);
  }
}, [JSON.stringify(completions), habit.id, activeDate ? activeDate.toISOString() : null]);

  const groupIds = getLinkedGroup(habit, allHabits);
  const linkedDone = isAnyOfGroupDone(groupIds, allHabits, activeDate, localCompletions);

  // Endgültiger Done-Status (auch für virtuelle Karten wie Gym, die nicht in allHabits stehen)
  const done = isBadHabit ? ownCount <= ownLimit : (linkedDone || ownCount >= ownLimit);

  // Wochenfortschritt (nur bis inkl. „heute“)
  const weekISOs = weekIsoList(activeDate);
  const by = localCompletions?.[habit.id] || {};
  const upToToday = weekISOs.filter((iso) => iso <= todayISO);

  let weekProgress = 0;
  if (habit.frequency === "täglich" || habit.frequency === "pro_tag") {
    const reachedDays = upToToday.filter((iso) => (by[iso] || 0) >= ownLimit).length;
    weekProgress = upToToday.length > 0 ? reachedDays / upToToday.length : 0;
  } else {
    const weekCountSoFar = upToToday.reduce(
      (sum, iso) => sum + Number(by[iso] || 0),
      0
    );
    weekProgress = ownLimit > 0 ? weekCountSoFar / ownLimit : 0; // kann >1 werden
  }

  /* ------------------------------- UI-States ------------------------------- */

  const [menuOpen, setMenuOpen] = useState(false);
  const [partyMode, setPartyMode] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [shake, setShake] = useState(false);
  const [showIntensity, setShowIntensity] = useState(false);
  const [modalEditSession, setModalEditSession] = useState(null);
  const { setHoveredHabitId } = useContext(AppContext);
  const prevDoneRef = useRef(done);

  useEffect(() => {
    if (!prevDoneRef.current && done && !isPreview) {
      setConfetti(true);
      setShake(true);
      if (navigator.vibrate) navigator.vibrate([30, 30, 50]);
      const t = setTimeout(() => {
        setConfetti(false);
        setShake(false);
      }, 950);
      prevDoneRef.current = done;
      return () => clearTimeout(t);
    }
    prevDoneRef.current = done;
  }, [done, isPreview]);

  // Long-Press fürs Dropdown
    const timer = useRef(null);
    const startPos = useRef({ x: 0, y: 0 });

    const handlePressStart = (e) => {
    const touch = e.touches ? e.touches[0] : null;
    if (touch) startPos.current = { x: touch.clientX, y: touch.clientY };

    timer.current = setTimeout(() => {
        setMenuOpen(true);
    }, 600);
    };

    const handlePressMove = (e) => {
    const touch = e.touches?.[0];
    if (!touch || !timer.current) return;
    const dx = Math.abs(touch.clientX - startPos.current.x);
    const dy = Math.abs(touch.clientY - startPos.current.y);
    if (dx > 10 || dy > 10) clearTimeout(timer.current); // Finger bewegt → abbrechen
    };

    const handlePressEnd = () => {
    clearTimeout(timer.current);
    };

const handleIncrement = () => {
  // Open the workout log modal for a new session; actual increment happens on Save (alsoIncrement)
  setModalEditSession(null);
  setShowIntensity(true);
};

const cardColor = done
  ? `backdrop-blur-xl bg-white/50 dark:bg-neutral-900/45 border-emerald-500/30 text-slate-500 dark:text-neutral-400 shadow-sm`
  : `backdrop-blur-xl bg-white/65 dark:bg-neutral-900/55 border-white/60 dark:border-white/10 shadow-lg shadow-slate-900/5 dark:shadow-black/25 hover:border-white/80 dark:hover:border-white/20`;

  /* -------------------------------- Render -------------------------------- */

  return (
    <Card
      className={`relative group flex-row py-3 px-4 border rounded-2xl shadow-xl shadow-slate-200 dark:shadow-neutral-900 transition-all duration-500
        ${cardColor}
        ${partyMode ? "animate-[party_0.8s_ease-in-out]" : ""}
        ${shake ? "animate-shake" : ""}
      `}
      onMouseEnter={() => setHoveredHabitId(habit.id)}
      onMouseLeave={() => {
        setTimeout(() => setHoveredHabitId(null), 50000);
      }}
      onMouseDown={() => {
        console.log('test', habit.id)
        handlePressStart();
        setHoveredHabitId(habit.id);
      }}
      onMouseUp={() => {
        handlePressEnd();
        setTimeout(() => setHoveredHabitId(null), 5000);
      }}
      onTouchStart={() => {
                console.log('test', habit.id)
        setHoveredHabitId(habit.id);
      }}
      onTouchMove={handlePressMove}
      onTouchEnd={() => {
        handlePressEnd();
        setTimeout(() => setHoveredHabitId(null), 5000);
      }}
    >

      {/* Kopfzeile */}
      <div className="flex flex-1 items-center justify-between gap-2 relative z-10 min-w-0">
        <div
          onClick={() => {
            if (todaySession && !isPreview) {
              setModalEditSession(todaySession);
              setShowIntensity(true);
            }
          }}
          className={`flex flex-1 items-center gap-3 pl-1 min-w-0 ${
            todaySession && !isPreview ? "cursor-pointer" : ""
          }`}
        >
          <div className={`p-2.5 rounded-xl border shrink-0 ${disciplineMeta.badgeClass}`}>
            {React.createElement(
              Icons[habit.icon] || CustomIcons[habit.icon] || Icons[disciplineMeta.icon] || Icons.Dumbbell,
              { size: 20 }
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-800 dark:text-neutral-100 text-sm sm:text-base truncate">
              {habit.name}
            </h3>
            <div className="text-xs text-slate-500 dark:text-neutral-400 flex items-center gap-2 flex-wrap mt-0.5">
              <span>
                {ownCount}/{ownLimit}{" "}
                <span className="opacity-70">
                  {habit.frequency === "täglich"
                    ? "täglich"
                    : habit.frequency === "pro_woche"
                    ? "pro Woche"
                    : habit.frequency === "pro_monat"
                    ? "pro Monat"
                    : habit.frequency === "pro_jahr"
                    ? "pro Jahr"
                    : ""}
                </span>
              </span>
            </div>
          </div>
        </div>

        {!isPreview &&
          (streakOverride !== null
            ? streakOverride > 0
            : Math.abs(streak) >= 3) && (
            <StreakBadge
              value={streakOverride !== null ? streakOverride : streak}
              minVisible={streakOverride !== null ? 1 : 3}
              className={hideMenu ? "mr-2" : ""}
            />
          )}
        
        {!isPreview && !hideMenu && (
        <Dropdown isOpen={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownTrigger>
            <Button
              isIconOnly
              size="sm"
              variant="light"
              color="default"
              onPress={() => setMenuOpen(!menuOpen)}
              className="mr-2"
            >
              <MoreVertical className="dark:text-neutral-600" size={16} />
            </Button>
          </DropdownTrigger>
          <DropdownMenu
            aria-label="Habit actions"
            onAction={(key) => {
              if (key === "edit" && onEditRequest) onEditRequest(habit);
              if (key === "delete") {
                toast.custom(
                  (t) => (
                    <div className="w-[calc(100vw-32px)] max-w-sm rounded-2xl px-4 py-3 backdrop-blur-xl bg-white/95 dark:bg-neutral-900/95 text-slate-900 dark:text-white border border-slate-200/80 dark:border-neutral-800 shadow-xl shadow-indigo-500/15 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold truncate">
                        „{habit.name}“ löschen?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 active:scale-95 transition-transform"
                          onClick={() => toast.remove(t.id)}
                        >
                          Abbrechen
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500 text-white shadow-sm shadow-rose-500/25 active:scale-95 transition-transform"
                          onClick={() => {
                            toast.remove(t.id);
                            onDeleteRequest(habit);
                          }}
                        >
                          Löschen
                        </button>
                      </div>
                    </div>
                  ),
                  { duration: 5000 }
                );
              }
              setMenuOpen(false);
            }}
          >
            <DropdownItem key="edit" startContent={<Edit3 size={14} />}>
              Bearbeiten
            </DropdownItem>
            <DropdownItem
              key="intensity"
              startContent={<Activity size={16} />}
              onPress={() => {
                setModalEditSession(null);
                setShowIntensity(true);
              }}
            >
              Training loggen / Details
            </DropdownItem>
            <DropdownItem
              key="delete"
              color="danger"
              startContent={<Trash2 size={14} />}
            >
              Löschen
            </DropdownItem>
          </DropdownMenu>
        </Dropdown>
        )}
      </div>

      {/* Button + Konfetti + Progress-Ring */}
      <div className="flex items-center justify-between relative z-10 shrink-0">
        <div className="relative flex items-center justify-center w-12 h-12">
          {/* Konfetti hinter dem Button */}
          <div className="absolute inset-0 z-0 pointer-events-none">
            <ButtonConfetti trigger={confetti} />
          </div>

          {/* Fortschrittsring (nur wenn noch nicht erledigt) */}
          {!done && (
            <svg
              className="absolute inset-0 -rotate-90 pointer-events-none"
              width="48"
              height="48"
              viewBox="0 0 48 48"
            >
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                strokeWidth="4"
                className="stroke-slate-200 dark:stroke-neutral-700"
              />
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                strokeWidth="4"
                strokeDasharray={2 * Math.PI * 20}
                strokeDashoffset={2 * Math.PI * 20 * (1 - Math.min(1, weekProgress))}
                strokeLinecap="round"
                style={
                  groupColor?.startsWith("#") ? { stroke: groupColor } : undefined
                }
                className={`transition-all duration-500 ease-out ${
                  groupColor?.startsWith("#")
                    ? ""
                    : groupColor === "violet"
                    ? "stroke-violet-500"
                    : groupColor === "sky"
                    ? "stroke-sky-500"
                    : groupColor === "emerald"
                    ? "stroke-emerald-500"
                    : groupColor === "amber"
                    ? "stroke-amber-500"
                    : groupColor === "rose"
                    ? "stroke-rose-500"
                    : "stroke-indigo-500"
                }`}
              />
            </svg>
          )}

          {/* Hauptbutton (startet auch bei done eine neue Einheit, z. B. 2x Laufen) */}
          <Button
            isIconOnly
            size="md"
            aria-label={done ? "Weitere Einheit starten" : "Einheit starten"}
            className={`border-0 rounded-full relative z-10 transition-all duration-300 ${
              done
                ? "h-10 w-10 bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                : "h-9 w-9 bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300"
            }`}
            onPress={
              !isPreview
                ? () => {
                    if (onQuickAction) {
                      onQuickAction();
                    } else {
                      handleIncrement();
                    }
                  }
                : undefined
            }
            isDisabled={isPreview}
          >
            {done ? (
              <Check className="animate-pop" size={20} strokeWidth={2.5} />
            ) : isBadHabit ? (
              <X size={20} strokeWidth={2.25} />
            ) : (
              <Plus size={20} strokeWidth={2.25} />
            )}
          </Button>
        </div>
      </div>
      <HabitIntensityModal
        isOpen={showIntensity}
        habit={habit}
        date={activeDate}
        editSession={modalEditSession}
        alsoIncrement
        onClose={() => {
          setShowIntensity(false);
          setModalEditSession(null);
        }}
      />
    </Card>
  );
}