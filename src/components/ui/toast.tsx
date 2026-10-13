"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";
type Toast = { id: number; kind: ToastKind; title: string; description?: string };

const ToastContext = createContext<((t: Omit<Toast, "id">) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = Date.now() + Math.random();
      setToasts((all) => [...all.slice(-3), { ...t, id }]);
      setTimeout(() => dismiss(id), t.kind === "error" ? 6500 : 4000);
    },
    [dismiss],
  );

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:items-end"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = t.kind === "success" ? CheckCircle2 : t.kind === "error" ? XCircle : Info;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 24, scale: 0.94, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: 60, scale: 0.96, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl border border-maroon-900/10 bg-beige-50/95 p-4 pr-10 shadow-lift backdrop-blur-xl"
              >
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 w-1",
                    t.kind === "success" && "bg-emerald-600",
                    t.kind === "error" && "bg-maroon-600",
                    t.kind === "info" && "bg-gold-500",
                  )}
                />
                <Icon
                  className={cn(
                    "mt-0.5 size-5 shrink-0",
                    t.kind === "success" && "text-emerald-700",
                    t.kind === "error" && "text-maroon-600",
                    t.kind === "info" && "text-gold-500",
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-[13px] leading-snug text-ink-600">{t.description}</p>}
                </div>
                <button
                  onClick={() => dismiss(t.id)}
                  className="absolute top-3 right-3 rounded-lg p-1 text-ink-500 transition hover:bg-maroon-900/5 hover:text-ink-900"
                  aria-label="Dismiss notification"
                >
                  <X className="size-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
