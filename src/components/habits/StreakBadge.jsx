import React from "react";
import { Flame, Snowflake } from "lucide-react";

/**
 * 🔥 StreakBadge – zeigt positive oder negative Streaks ab einem Wert von ±3
 *
 * Props:
 *  - value: number (positiver oder negativer Streak)
 *  - minVisible?: number (Standard = 3)
 *  - size?: 'sm' | 'md' | 'lg' (Standard = 'sm')
 *  - className?: string (optionale Tailwind-Klassen)
 */
export default function StreakBadge({ value, minVisible = 3, size = "sm", className = "" }) {
  if (!value || Math.abs(value) < minVisible) return null;

  const isPositive = value > 0;
  const bg = isPositive
    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25"
    : "bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-500/25";
  const icon = isPositive ? (
    <Flame size={size === "lg" ? 16 : 12} className="text-amber-500 shrink-0" />
  ) : (
    <Snowflake size={size === "lg" ? 16 : 12} className="text-rose-500 shrink-0" />
  );

  return (
    <div
      className={`inline-flex items-center h-6 px-2 rounded-full text-[11px] gap-1 font-bold select-none shrink-0 ${bg} ${className}`}
    >
      {icon}
      <span>{Math.abs(value)}</span>
    </div>
  );
}