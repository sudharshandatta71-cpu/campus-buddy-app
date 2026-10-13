"use client";

import { motion } from "motion/react";
import { Check } from "lucide-react";
import { PASSWORD_CHECKS, passwordScore } from "@/lib/password";
import { cn } from "@/lib/utils";

const LEVELS = [
  { label: "Too weak", color: "bg-maroon-300" },
  { label: "Weak", color: "bg-maroon-500" },
  { label: "Fair", color: "bg-gold-500" },
  { label: "Strong", color: "bg-emerald-600" },
  { label: "Excellent", color: "bg-emerald-700" },
];

export function PasswordStrength({ password }: { password: string }) {
  const score = passwordScore(password);
  const level = LEVELS[score];

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="flex items-center gap-3 px-1 pt-2.5">
        <div className="flex flex-1 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-maroon-900/8">
              <motion.div
                className={cn("h-full rounded-full", level.color)}
                initial={false}
                animate={{ width: score > i ? "100%" : "0%" }}
                transition={{ type: "spring", stiffness: 260, damping: 30, delay: i * 0.04 }}
              />
            </div>
          ))}
        </div>
        <span className="w-16 text-right text-[11.5px] font-semibold text-ink-600">{level.label}</span>
      </div>
      <ul className="flex flex-wrap gap-1.5 px-1 pt-2.5">
        {PASSWORD_CHECKS.map((c) => {
          const ok = c.test(password);
          return (
            <li
              key={c.id}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors duration-300",
                ok ? "border-emerald-600/25 bg-emerald-50 text-emerald-800" : "border-maroon-900/10 bg-white/60 text-ink-500",
              )}
            >
              <motion.span initial={false} animate={{ scale: ok ? 1 : 0.6, opacity: ok ? 1 : 0.4 }}>
                <Check className="size-3" strokeWidth={3} />
              </motion.span>
              {c.label}
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}
