// src/components/habits/HabitModal.jsx
import React, { useEffect, useState, useContext } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Input,
  Select,
  SelectItem,
} from "@nextui-org/react";
import { AppContext } from "../../context/AppContext";
import HabitCard from "./HabitCard";
import SheetHandle from "../ui/SheetHandle";
import * as Icons from "lucide-react";
import { ChevronDown } from "lucide-react";
import {
  DISCIPLINE_LIST,
  getDisciplineMeta,
  inferDiscipline,
} from "@/utils/trainingConfig";

const INPUT_CLASS_NAMES = {
  inputWrapper:
    "h-10 min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none data-[hover=true]:border-slate-300 dark:data-[hover=true]:border-neutral-600 group-data-[focus=true]:border-indigo-400/80 dark:group-data-[focus=true]:border-indigo-500/60 group-data-[focus=true]:ring-2 group-data-[focus=true]:ring-indigo-500/15 transition-all",
  input: "text-sm font-medium text-slate-900 dark:text-white",
  label: "text-[11px] font-semibold text-slate-500 dark:text-neutral-400 pb-1",
};

const SELECT_CLASS_NAMES = {
  trigger:
    "h-10 min-h-10 rounded-xl border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 shadow-none data-[hover=true]:border-slate-300 dark:data-[hover=true]:border-neutral-600",
  label: "text-[11px] font-semibold text-slate-500 dark:text-neutral-400 pb-1",
  popoverContent:
    "bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-2xl",
};

export default function HabitModal({
  isOpen,
  onOpenChange,
  onSave,
  initialHabit,
  groups = [],
}) {
  const { habits } = useContext(AppContext);
  const [showDetails, setShowDetails] = useState(false);

  const [form, setForm] = useState({
    id: null,
    name: "",
    description: "",
    discipline: "gym",
    frequency: "pro_woche",
    times_per_day: 1,
    times_per_week: 3,
    times_per_month: 1,
    times_per_year: 1,
    group_id: null,
    linked_ids: [],
    icon: "Dumbbell",
    type: "good",
    start_date: "",
    end_date: "",
  });

  useEffect(() => {
    if (initialHabit) {
      const disc = inferDiscipline(initialHabit);
      setForm((f) => ({
        ...f,
        ...initialHabit,
        discipline: disc,
        type: "good",
      }));
      setShowDetails(
        Boolean(
          initialHabit.description ||
            initialHabit.group_id ||
            (initialHabit.linked_ids && initialHabit.linked_ids.length > 0) ||
            initialHabit.start_date ||
            initialHabit.end_date
        )
      );
    } else {
      setForm({
        id: null,
        name: "",
        description: "",
        discipline: "gym",
        frequency: "pro_woche",
        times_per_day: 1,
        times_per_week: 3,
        times_per_month: 1,
        times_per_year: 1,
        group_id: null,
        linked_ids: [],
        icon: "Dumbbell",
        type: "good",
        start_date: "",
        end_date: "",
      });
      setShowDetails(false);
    }
  }, [initialHabit, isOpen]);

  const handleChange = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    if (!String(form.name || "").trim()) return;
    const newHabit = { ...form, name: form.name.trim() };
    const saved = await onSave(newHabit);
    const savedId = saved?.id ?? newHabit.id;

    // Rückwärtsverknüpfung
    if (savedId) {
      for (const lid of newHabit.linked_ids || []) {
        const other = habits.find((h) => String(h.id) === String(lid));
        const existingLinks = Array.isArray(other?.linked_ids)
          ? other.linked_ids
          : [];
        if (other && !existingLinks.map(String).includes(String(savedId))) {
          await onSave({
            ...other,
            linked_ids: [...existingLinks, savedId],
          });
        }
      }
    }
    onOpenChange(false);
  };

  const handleSelectDiscipline = (key) => {
    const meta = getDisciplineMeta(key);
    setForm((f) => ({
      ...f,
      discipline: key,
      icon: meta.icon,
      type: "good",
    }));
  };

  const selectableHabits = (habits || []).filter(
    (h) => String(h.id) !== String(form.id) && h.type !== "bad"
  );

  const activeMeta = getDisciplineMeta(form.discipline || "gym");
  const HeaderIcon = Icons[activeMeta.icon] || Icons.Dumbbell;

  const freqKey =
    form.frequency === "täglich"
      ? "times_per_day"
      : form.frequency === "pro_woche"
      ? "times_per_week"
      : form.frequency === "pro_monat"
      ? "times_per_month"
      : "times_per_year";

  const freqUnitLabel =
    form.frequency === "täglich"
      ? "/ Tag"
      : form.frequency === "pro_woche"
      ? "/ Woche"
      : form.frequency === "pro_monat"
      ? "/ Monat"
      : "/ Jahr";

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom-center"
      backdrop="blur"
      scrollBehavior="inside"
      className="max-w-full sm:max-w-lg m-0 sm:m-auto"
    >
      <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-hidden">
        {(onClose) => (
          <>
            <SheetHandle onClose={onClose} />
            <ModalHeader className="flex items-center gap-3 px-4 pt-2 pb-3 border-b border-slate-100 dark:border-neutral-800/80 shrink-0">
              <div className={`p-2 rounded-xl border ${activeMeta.badgeClass}`}>
                <HeaderIcon size={18} />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  {form.id ? "Routine bearbeiten" : "Neue Routine"}
                </div>
                <div className="text-xs font-normal text-slate-500 dark:text-neutral-400">
                  Disziplin, Name und Trainingsziel festlegen
                </div>
              </div>
            </ModalHeader>

            <ModalBody className="space-y-4 px-4 pt-3 pb-3 overflow-y-auto overscroll-contain flex-1 min-h-0">
              {/* 1. Disziplin */}
              <div
                style={{
                  maskImage:
                    "linear-gradient(to right, black calc(100% - 14px), transparent)",
                  WebkitMaskImage:
                    "linear-gradient(to right, black calc(100% - 14px), transparent)",
                }}
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-3"
              >
                {DISCIPLINE_LIST.map((d) => {
                  const DIcon = Icons[d.icon] || Icons.Dumbbell;
                  const active = (form.discipline || "gym") === d.key;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => handleSelectDiscipline(d.key)}
                      className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
                        active
                          ? `${d.badgeClass} shadow-sm`
                          : "bg-slate-50/80 dark:bg-neutral-800/70 border-slate-200/80 dark:border-neutral-700/70 text-slate-600 dark:text-neutral-300"
                      }`}
                    >
                      <DIcon size={14} />
                      <span className="whitespace-nowrap">{d.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 2. Live-Vorschau */}
              <div>
                <HabitCard
                  habit={form}
                  activeDate={
                    form.start_date ? new Date(form.start_date) : new Date()
                  }
                  completions={{}}
                  increment={() => {}}
                  isPreview
                />
              </div>

              {/* 3. Name */}
              <Input
                size="sm"
                variant="bordered"
                label="Name der Routine"
                labelPlacement="outside"
                value={form.name}
                onValueChange={(v) => handleChange("name", v)}
                placeholder="z. B. 5 km Lauf, Kraulen, Mobility …"
                classNames={INPUT_CLASS_NAMES}
              />

              {/* 4. Wiederholung & Zielwert in einer Zeile */}
              <div className="grid grid-cols-2 gap-2.5 items-end">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                    Wiederholung
                  </span>
                  <div className="relative">
                    <select
                      aria-label="Wiederholung"
                      value={form.frequency}
                      onChange={(e) => handleChange("frequency", e.target.value)}
                      className="w-full h-10 pl-3 pr-8 appearance-none rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400/80 dark:focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/15 transition-all"
                    >
                      <option value="täglich">Täglich</option>
                      <option value="pro_woche">Wöchentlich</option>
                      <option value="pro_monat">Monatlich</option>
                      <option value="pro_jahr">Jährlich</option>
                    </select>
                    <ChevronDown
                      size={14}
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </label>

                <Input
                  size="sm"
                  type="number"
                  min={1}
                  variant="bordered"
                  label="Ziel"
                  labelPlacement="outside"
                  value={String(form[freqKey] ?? 1)}
                  onValueChange={(v) =>
                    handleChange(freqKey, Math.max(1, Number(v) || 1))
                  }
                  endContent={
                    <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                      {freqUnitLabel}
                    </span>
                  }
                  classNames={INPUT_CLASS_NAMES}
                />
              </div>

              {/* 5. Einklappbare Details (ohne Box-in-Box) */}
              <div className="border-t border-slate-200/70 dark:border-neutral-800 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDetails((v) => !v)}
                  className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-neutral-200 transition-colors"
                >
                  <span>Details</span>
                  <ChevronDown
                    size={15}
                    className={`transition-transform duration-200 ${
                      showDetails ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showDetails && (
                  <div className="animate-exercise-expand">
                    <div className="pt-2.5 space-y-3 min-w-0">
                    <Input
                      size="sm"
                      variant="bordered"
                      label="Beschreibung / Fokus (optional)"
                      labelPlacement="outside"
                      placeholder="z. B. Zone 2 oder lockeres Tempo"
                      value={form.description}
                      onValueChange={(v) => handleChange("description", v)}
                      classNames={INPUT_CLASS_NAMES}
                    />

                    {groups.length > 0 && (
                      <Select
                        size="sm"
                        variant="bordered"
                        label="Gruppe (optional)"
                        labelPlacement="outside"
                        placeholder="Gruppe wählen"
                        selectedKeys={
                          form.group_id ? [String(form.group_id)] : []
                        }
                        onSelectionChange={(v) => {
                          const val = Array.from(v)[0];
                          handleChange("group_id", val ? Number(val) : null);
                        }}
                        classNames={SELECT_CLASS_NAMES}
                      >
                        {groups.map((g) => (
                          <SelectItem key={String(g.id)}>{g.name}</SelectItem>
                        ))}
                      </Select>
                    )}

                    {selectableHabits.length > 0 && (
                      <Select
                        size="sm"
                        variant="bordered"
                        label="Mit Training verknüpfen (optional)"
                        labelPlacement="outside"
                        placeholder="Training wählen"
                        selectionMode="multiple"
                        selectedKeys={
                          new Set((form.linked_ids || []).map(String))
                        }
                        onSelectionChange={(keys) => {
                          const ids = Array.from(keys).map((k) => Number(k));
                          handleChange("linked_ids", ids);
                        }}
                        classNames={SELECT_CLASS_NAMES}
                      >
                        {selectableHabits.map((h) => (
                          <SelectItem key={String(h.id)} textValue={h.name}>
                            {h.name} · {getDisciplineMeta(h).label}
                          </SelectItem>
                        ))}
                      </Select>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block min-w-0">
                        <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                          Beginnt am
                        </span>
                        <input
                          type="date"
                          value={form.start_date || ""}
                          onChange={(e) =>
                            handleChange("start_date", e.target.value)
                          }
                          className="block appearance-none box-border w-full min-w-0 max-w-full h-10 px-3 rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400/80 dark:focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/15 transition-all"
                        />
                      </label>
                      <label className="block min-w-0">
                        <span className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400 mb-1.5">
                          Endet am
                        </span>
                        <input
                          type="date"
                          value={form.end_date || ""}
                          onChange={(e) =>
                            handleChange("end_date", e.target.value)
                          }
                          className="block appearance-none box-border w-full min-w-0 max-w-full h-10 px-3 rounded-xl text-sm font-medium border border-slate-200/80 dark:border-neutral-700/70 bg-slate-50/80 dark:bg-neutral-800/70 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400/80 dark:focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/15 transition-all"
                        />
                      </label>
                    </div>
                    </div>
                  </div>
                )}
              </div>
            </ModalBody>

            <ModalFooter className="px-4 pt-3 pb-5 border-t border-slate-100 dark:border-neutral-800/80">
              <Button variant="light" onPress={onClose}>
                Abbrechen
              </Button>
              <Button
                isDisabled={!String(form.name || "").trim()}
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
