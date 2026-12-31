// src/components/gym/TestDayModal.jsx
import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Input,
  Textarea,
  Chip,
} from "@nextui-org/react";
import { Trophy, Plus, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { AppContext } from "../../context/AppContext";
import { toISO } from "../index";
import { GYM_SPLITS, getExercisesForDay } from "@/utils/gymSplits";
import SheetHandle from "../ui/SheetHandle";

export default function TestDayModal({
  isOpen,
  onClose,
  date,
  presetSplitDay = null,
}) {
  const { testDays, logTestDay, gymConfig, getSplitForDate } =
    useContext(AppContext);
  const targetISO = toISO(date || new Date());

  const activeCfg = getSplitForDate ? getSplitForDate(targetISO) : gymConfig;
  const activeSplit = GYM_SPLITS[activeCfg?.split] || GYM_SPLITS.ppl;

  const [splitDay, setSplitDay] = useState(
    presetSplitDay || activeSplit.days[0]
  );
  const [results, setResults] = useState([]);
  const [customName, setCustomName] = useState("");
  const [notes, setNotes] = useState("");

  const suggestedExercises = useMemo(
    () => getExercisesForDay(splitDay),
    [splitDay]
  );

  const loadDefaultsForSplitDay = (dayName) => {
    const latestForDay = (testDays || []).find(
      (t) => (t.splitDay || t.split_day) === dayName
    );
    if (latestForDay?.results?.length) {
      setResults(
        latestForDay.results.map((r) => ({
          name: r.name,
          weight: r.weight ?? "",
          reps: r.reps ?? "",
        }))
      );
    } else {
      const defaults = getExercisesForDay(dayName).slice(0, 3);
      setResults(defaults.map((name) => ({ name, weight: "", reps: "" })));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const initialDay = presetSplitDay || activeSplit.days[0];
    setSplitDay(initialDay);
    loadDefaultsForSplitDay(initialDay);
    setCustomName("");
    setNotes("");
  }, [isOpen, presetSplitDay]);

  const handleSelectSplitDay = (dayName) => {
    setSplitDay(dayName);
    loadDefaultsForSplitDay(dayName);
  };

  const addExercise = (name) => {
    const clean = name.trim();
    if (!clean) return;
    if (results.some((r) => r.name.toLowerCase() === clean.toLowerCase())) return;
    setResults((prev) => [...prev, { name: clean, weight: "", reps: "" }]);
  };

  const updateRow = (idx, field, val) => {
    setResults((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r))
    );
  };

  const removeRow = (idx) => {
    setResults((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    const valid = results
      .filter((r) => r.weight !== "" || r.reps !== "")
      .map((r) => ({
        name: r.name,
        weight: r.weight !== "" ? Number(r.weight) : null,
        reps: r.reps !== "" ? Number(r.reps) : null,
      }));

    if (valid.length === 0) {
      toast.error("Bitte mindestens ein Gewicht oder Wiederholungen eintragen");
      return;
    }

    logTestDay({
      date: targetISO,
      splitDay,
      notes: notes.trim(),
      results: valid,
    });
    toast.success(`Testtag (${splitDay}) gespeichert`);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onClose}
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
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
                <Trophy size={18} />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  Testtag · {splitDay}
                </div>
                <div className="text-xs font-normal text-slate-500 dark:text-neutral-400">
                  {activeSplit.label} · {targetISO}
                </div>
              </div>
            </ModalHeader>

            <ModalBody className="space-y-4 px-4 pt-1">
              {/* Split Day Selector */}
              <div className="flex flex-wrap gap-1.5">
                {activeSplit.days.map((day) => (
                  <Chip
                    key={day}
                    size="sm"
                    variant={splitDay === day ? "solid" : "flat"}
                    color={splitDay === day ? "warning" : "default"}
                    className="cursor-pointer font-semibold"
                    onClick={() => handleSelectSplitDay(day)}
                  >
                    {day}
                  </Chip>
                ))}
              </div>

              {/* Quick-Pick Exercises for this Split Day */}
              <div className="flex flex-wrap gap-1.5">
                {suggestedExercises.map((ex) => {
                  const added = results.some(
                    (r) => r.name.toLowerCase() === ex.toLowerCase()
                  );
                  return (
                    <button
                      key={ex}
                      type="button"
                      disabled={added}
                      onClick={() => addExercise(ex)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all ${
                        added
                          ? "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-300 opacity-60"
                          : "bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-300"
                      }`}
                    >
                      + {ex}
                    </button>
                  );
                })}
              </div>

              {/* Custom Exercise */}
              <div className="flex gap-2">
                <Input
                  size="sm"
                  variant="bordered"
                  placeholder="Andere Übung…"
                  value={customName}
                  onValueChange={setCustomName}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addExercise(customName);
                      setCustomName("");
                    }
                  }}
                />
                <Button
                  isIconOnly
                  size="sm"
                  variant="flat"
                  onPress={() => {
                    addExercise(customName);
                    setCustomName("");
                  }}
                >
                  <Plus size={16} />
                </Button>
              </div>

              {/* Exercise Rows */}
              <div className="divide-y divide-slate-200/70 dark:divide-neutral-800">
                {results.map((r, idx) => (
                  <div key={r.name} className="py-2.5 first:pt-1 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-neutral-100">
                        {r.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="text-slate-400 hover:text-rose-500 p-0.5"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="number"
                        step="0.5"
                        label="Gewicht (kg)"
                        labelPlacement="outside"
                        placeholder="z. B. 85"
                        value={String(r.weight)}
                        onValueChange={(v) => updateRow(idx, "weight", v)}
                        variant="bordered"
                      />
                      <Input
                        type="number"
                        label="Wdh"
                        labelPlacement="outside"
                        placeholder="z. B. 8"
                        value={String(r.reps)}
                        onValueChange={(v) => updateRow(idx, "reps", v)}
                        variant="bordered"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <Textarea
                label="Notiz (optional)"
                labelPlacement="outside"
                placeholder="z. B. Körpergewicht 78 kg"
                value={notes}
                onValueChange={setNotes}
                variant="bordered"
                minRows={2}
                maxRows={3}
              />
            </ModalBody>

            <ModalFooter className="px-4 pb-5">
              <Button variant="light" onPress={closeModal}>
                Abbrechen
              </Button>
              <Button
                className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold shadow-md shadow-indigo-500/25"
                onPress={handleSave}
              >
                Speichern
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
