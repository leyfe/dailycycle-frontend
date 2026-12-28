// src/components/layout/HeaderBar.jsx
import React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@nextui-org/react";
import { Dumbbell, Plus, TrendingUp, Settings } from "lucide-react";

export default function HeaderBar({
  left,
  right,
  onNewHabit,
  title = "Training",
  subtitle,
}) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/75 dark:bg-neutral-950/75 border-b border-slate-200/70 dark:border-neutral-800/80">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        {left ? (
          left
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
              <Dumbbell size={18} />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-neutral-400 leading-tight">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
        )}

        {right ? (
          right
        ) : (
          <div className="flex items-center gap-2">
            <Button
              isIconOnly
              variant="flat"
              radius="full"
              size="sm"
              aria-label="Fortschritt"
              onPress={() => navigate("/stats")}
              className="hidden sm:flex bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-200"
            >
              <TrendingUp size={17} />
            </Button>
            <Button
              isIconOnly
              variant="flat"
              radius="full"
              size="sm"
              aria-label="Einstellungen"
              onPress={() => navigate("/settings")}
              className="hidden sm:flex bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-200"
            >
              <Settings size={17} />
            </Button>
            {onNewHabit && (
              <Button
                size="sm"
                radius="full"
                onPress={onNewHabit}
                startContent={<Plus size={16} />}
                className="bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 text-white font-semibold shadow-lg shadow-indigo-500/30 px-4"
              >
                Training
              </Button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
