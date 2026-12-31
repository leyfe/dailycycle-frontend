// src/components/gym/LongTimerModal.jsx
import React, { useEffect, useState } from "react";
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@nextui-org/react";
import { Clock } from "lucide-react";
import SheetHandle from "../ui/SheetHandle";

const PRESETS = [30, 45, 60, 75, 90];

function formatLongDuration(sec) {
  const totalMin = Math.floor(sec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} Std. ${m} Min.` : `${m} Min.`;
}

export default function LongTimerModal({
  isOpen,
  elapsedSec = 0,
  onCancel,
  onConfirm,
}) {
  const [minutes, setMinutes] = useState("60");

  useEffect(() => {
    if (isOpen) {
      setMinutes("60");
    }
  }, [isOpen]);

  const parsed = Math.max(1, Math.round(Number(minutes) || 0));

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel?.();
      }}
      placement="center"
      backdrop="blur"
      className="max-w-[calc(100vw-32px)] sm:max-w-sm"
    >
      <ModalContent className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-2xl">
        <SheetHandle onClose={() => onCancel?.()} />
        <ModalHeader className="flex items-center gap-2.5 px-4 pt-2 pb-1">
          <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
            <Clock size={18} />
          </div>
          <span className="text-base font-bold text-slate-900 dark:text-white">
            Timer vergessen zu stoppen?
          </span>
        </ModalHeader>

        <ModalBody className="space-y-3 px-4 py-2">
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            Die Session läuft bereits{" "}
            <strong className="text-slate-800 dark:text-neutral-200">
              {formatLongDuration(elapsedSec)}
            </strong>{" "}
            (über 1,5 Std.). Dauer manuell anpassen?
          </p>

          <div className="grid grid-cols-5 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setMinutes(String(p))}
                className={`py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  Number(minutes) === p
                    ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-sm"
                    : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                }`}
              >
                {p}m
              </button>
            ))}
          </div>

          <Input
            type="number"
            inputMode="numeric"
            min={1}
            label="Dauer (Minuten)"
            labelPlacement="outside"
            value={minutes}
            onValueChange={setMinutes}
            variant="bordered"
          />
        </ModalBody>

        <ModalFooter className="flex flex-wrap items-center justify-end gap-2 px-4 pb-4 pt-2">
          <Button size="sm" variant="light" onPress={onCancel}>
            Abbrechen
          </Button>
          <Button
            size="sm"
            variant="flat"
            onPress={() => onConfirm?.(null)}
          >
            Laufzeit behalten
          </Button>
          <Button
            size="sm"
            isDisabled={!Number(minutes) || Number(minutes) < 1}
            className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold"
            onPress={() => onConfirm?.(parsed)}
          >
            Mit {parsed}m speichern
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
