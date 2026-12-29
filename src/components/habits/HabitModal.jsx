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
  Tabs,
  Tab,
  Card,
  CardBody,
} from "@nextui-org/react";
import { AppContext } from "../../context/AppContext";
import HabitCard from "./HabitCard";
import * as Icons from "lucide-react";
import { DISCIPLINE_LIST, getDisciplineMeta, inferDiscipline } from "@/utils/trainingConfig";

export default function HabitModal({
  isOpen,
  onOpenChange,
  onSave,
  initialHabit,
  groups,
}) {
  const { habits } = useContext(AppContext);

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
      setForm((f) => ({ ...f, ...initialHabit, discipline: disc, type: "good" }));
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
    }
  }, [initialHabit, isOpen]);

  const handleChange = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    const newHabit = { ...form };
    const saved = await onSave(newHabit);
    const savedId = saved?.id ?? newHabit.id;

    // Rückwärtsverknüpfung
    if (savedId) {
      for (const lid of newHabit.linked_ids || []) {
        const other = habits.find((h) => String(h.id) === String(lid));
        const existingLinks = Array.isArray(other?.linked_ids) ? other.linked_ids : [];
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

  const selectableHabits = habits.filter(
    (h) => String(h.id) !== String(form.id) && h.type !== "bad"
  );


  return (
    <Modal className="max-w-[90%] sm:max-w-screen-sm m-auto" isOpen={isOpen} onOpenChange={onOpenChange} size="lg" backdrop="blur" scrollBehavior="inside">
      <ModalContent className="">
        {(onClose) => (
          <>
            <ModalBody className="rounded-2xl bg-slate-50 dark:bg-neutral-900 text-slate-600 dark:text-neutral-200 space-y-6">
              <div className="flex flex-col pt-4">
                <span className="text-xl font-bold text-slate-900 dark:text-white">
                  {form.id ? "Training bearbeiten" : "Neues Training anlegen"}
                </span>
                <span className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  Wähle eine Disziplin und dein Wochenziel
                </span>
              </div>

              {/* 5 Trainings-Disziplinen */}
              <div className="grid grid-cols-5 gap-1.5">
                {DISCIPLINE_LIST.map((d) => {
                  const DIcon = Icons[d.icon] || Icons.Dumbbell;
                  const active = (form.discipline || "gym") === d.key;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => handleSelectDiscipline(d.key)}
                      className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl border text-xs font-semibold transition-all ${
                        active
                          ? `${d.badgeClass} shadow-sm scale-[1.02]`
                          : "border-slate-200 dark:border-neutral-800 text-slate-500 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <DIcon size={20} />
                      <span>{d.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 🪪 Vorschau HabitCard */}
              <div className="mt-1">
                <HabitCard
                  habit={form}
                  activeDate={form.start_date ? new Date(form.start_date) : new Date()}
                  completions={{}}
                  increment={() => {}}
                  isPreview
                />
              </div>

              {/* 🎨 Details */}
              <div className="space-y-3">
                <Input
                  label="Trainingsname"
                  value={form.name}
                  onValueChange={(v) => handleChange("name", v)}
                  placeholder="z. B. Oberkörper, 5 km Lauf, Kraulen, Mobility …"
                  variant="bordered"
                />

                <Input
                  label="Beschreibung / Fokus (optional)"
                  placeholder="z. B. Push/Pull/Legs oder Zone 2"
                  value={form.description}
                  onValueChange={(v) => handleChange("description", v)}
                  variant="bordered"
                />
              </div>

              {/* ⚙️ Allgemein */}
              <div className="space-y-3">
                <h4 className="font-semibold text-sm text-slate-600 dark:text-neutral-200">
                  Allgemein
                </h4>

                <Select
                  label="Gruppe"
                  selectedKeys={[String(form.group_id ?? "null")]}
                  onSelectionChange={(v) => {
                    const val = Array.from(v)[0];
                    handleChange(
                      "group_id",
                      val === "null" ? null : Number(val)
                    );
                  }}
                  classNames={{
                    base: "data-[filled=true]:bg-neutral-800 data-[focus=true]:bg-neutral-800 bg-neutral-100 rounded-2xl",
                    trigger: "border-1 border-neutral-600 bg-neutral-800 group-data-[focus=true]:bg-neutral-900 hover:!bg-neutral-900",
                    value: "text-neutral-300",
                    label: "text-neutral-500",
                    listboxWrapper: "bg-neutral-800",
                    popoverContent: "bg-neutral-800",
                  }}
                >
                  {groups.map((g) => (
                    <SelectItem key={String(g.id)}>{g.name}</SelectItem>
                  ))}
                </Select>

                <Select
                  label="Wiederholung"
                  selectedKeys={[form.frequency]}
                  onSelectionChange={(v) =>
                    handleChange("frequency", Array.from(v)[0])
                  }
                  classNames={{
                    base: "data-[filled=true]:bg-neutral-800 data-[focus=true]:bg-neutral-800 bg-neutral-100 rounded-2xl",
                    trigger: "border-1 border-neutral-600 bg-neutral-800 group-data-[focus=true]:bg-neutral-900 hover:!bg-neutral-900",
                    value: "text-neutral-300",
                    label: "text-neutral-500",
                    listboxWrapper: "bg-neutral-800",
                    popoverContent: "bg-neutral-800",
                  }}
                >
                  <SelectItem key="täglich">Täglich</SelectItem>
                  <SelectItem key="pro_woche">Wöchentlich</SelectItem>
                  <SelectItem key="pro_monat">Monatlich</SelectItem>
                  <SelectItem key="pro_jahr">Jährlich</SelectItem>
                </Select>

                {form.frequency !== "täglich" && (
                  <Input
                    type="number"
                    label={`Ziele ${form.frequency.replace("pro_", "pro ")}`}
                    value={
                      form.frequency === "pro_woche"
                        ? form.times_per_week
                        : form.frequency === "pro_monat"
                        ? form.times_per_month
                        : form.times_per_year
                    }
                    onValueChange={(v) =>
                      handleChange(
                        form.frequency === "pro_woche"
                          ? "times_per_week"
                          : form.frequency === "pro_monat"
                          ? "times_per_month"
                          : "times_per_year",
                        Number(v)
                      )
                    }
                    min={1}
                    classNames={{
                      base: "data-[filled=true]:bg-neutral-800 data-[focus=true]:bg-neutral-800 bg-neutral-100 rounded-2xl",
                      inputWrapper: "border-1 border-neutral-600 bg-neutral-800 group-data-[focus=true]:bg-neutral-900 hover:!bg-neutral-900",
                      input: "text-neutral-300 placeholder:text-neutral-500",
                      label: "text-neutral-500",
                    }}
                  />
                )}

                <Select
                  label="Mit vorhandenem Training verknüpfen (optional)"
                  selectionMode="multiple"
                  selectedKeys={new Set((form.linked_ids || []).map(String))}
                  onSelectionChange={(keys) => {
                    const ids = Array.from(keys).map((k) => Number(k));
                    handleChange("linked_ids", ids);
                  }}
                  classNames={{
                    base: "data-[filled=true]:bg-neutral-800 data-[focus=true]:bg-neutral-800 bg-neutral-100 rounded-2xl",
                    trigger: "border-1 border-neutral-600 bg-neutral-800 group-data-[focus=true]:bg-neutral-900 hover:!bg-neutral-900",
                    value: "text-neutral-300",
                    label: "text-neutral-500",
                    listboxWrapper: "bg-neutral-800",
                    popoverContent: "bg-neutral-800",
                  }}
                >
                  {selectableHabits.map((h) => (
                    <SelectItem key={String(h.id)} textValue={h.name}>
                      {h.name} · {getDisciplineMeta(h).label}
                    </SelectItem>
                  ))}
                </Select>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    type="date"
                    label="Beginnt am"
                    value={form.start_date}
                    onValueChange={(v) => handleChange("start_date", v)}
                    classNames={{
                      base: "data-[filled=true]:bg-neutral-800 data-[focus=true]:bg-neutral-800 bg-neutral-100 rounded-2xl",
                      inputWrapper: "border-1 border-neutral-600 bg-neutral-800 group-data-[focus=true]:bg-neutral-900 hover:!bg-neutral-900",
                      input: "text-neutral-300 placeholder:text-neutral-500",
                      label: "text-neutral-500",
                    }}
                  />
                  <Input
                    type="date"
                    label="Endet am"
                    value={form.end_date}
                    onValueChange={(v) => handleChange("end_date", v)}
                    classNames={{
                      base: "data-[filled=true]:bg-neutral-800 data-[focus=true]:bg-neutral-800 bg-neutral-100 rounded-2xl",
                      inputWrapper: "border-1 border-neutral-600 bg-neutral-800 group-data-[focus=true]:bg-neutral-900 hover:!bg-neutral-900",
                      input: "text-neutral-300 placeholder:text-neutral-500",
                      label: "text-neutral-500",
                    }}
                  />
                </div>
              </div>
            </ModalBody>

            <ModalFooter className="bg-slate-50 dark:bg-neutral-800 rounded-2xl">
              <Button variant="light" onPress={onClose}>
                Abbrechen
              </Button>
              <Button className="bg-slate-500" color="primary" onPress={handleSave}>
                Speichern
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
} 