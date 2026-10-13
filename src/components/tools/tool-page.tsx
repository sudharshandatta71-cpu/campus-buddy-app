"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ToolHeader({
  icon: Icon,
  title,
  subtitle,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <motion.span
        initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 16 }}
        className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-gradient-to-br from-maroon-500 via-maroon-700 to-maroon-900 text-beige-50 shadow-glow"
      >
        <Icon className="size-6" />
      </motion.span>
      <div>
        <h1 className="font-display text-[1.9rem] leading-tight font-semibold tracking-tight text-maroon-900">{title}</h1>
        <p className="text-[14px] text-ink-500">{subtitle}</p>
      </div>
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StepLabel({ n, children }: { n: number; children: ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-2.5 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
      <span className="grid size-6 place-items-center rounded-full bg-maroon-700 text-[11px] text-beige-50">{n}</span>
      {children}
    </p>
  );
}

export function ChoiceGrid<T extends string | number>({
  options,
  value,
  onChange,
  columns = 3,
  layoutId,
  disabled,
}: {
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
  columns?: number;
  layoutId: string;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} role="radiogroup">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled || o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative cursor-pointer rounded-2xl border px-3 py-2.5 text-left transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-40",
              active ? "border-transparent text-beige-50" : "border-maroon-900/12 bg-white/70 text-ink-800 hover:border-maroon-500/35 hover:bg-white",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-2xl bg-gradient-to-br from-maroon-600 to-maroon-800 shadow-[0_8px_20px_-8px_rgb(122_21_38/0.8)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative block text-[13.5px] font-bold">{o.label}</span>
            {o.hint && (
              <span className={cn("relative block text-[11.5px]", active ? "text-beige-200/80" : "text-ink-500")}>{o.hint}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-5 shadow-soft backdrop-blur sm:p-6", className)}>
      {children}
    </div>
  );
}
