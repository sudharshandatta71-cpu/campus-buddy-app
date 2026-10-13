"use client";

import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  label: string;
  icon?: ReactNode;
  error?: string;
  hint?: ReactNode;
  trailing?: ReactNode;
};

/** Input with a floating label, leading icon, animated focus glow and inline error. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon, error, hint, trailing, className, type = "text", id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={cn("w-full", className)}>
      <div
        className={cn(
          "group relative rounded-2xl border bg-white/70 transition-all duration-300",
          "focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgb(176_42_62/0.10),0_8px_24px_-12px_rgb(122_21_38/0.35)]",
          error
            ? "border-maroon-500/70"
            : "border-maroon-900/12 hover:border-maroon-900/25 focus-within:border-maroon-500/60",
        )}
      >
        {icon && (
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-maroon-600 [&>svg]:size-[18px]">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          type={isPassword && reveal ? "text" : type}
          placeholder=" "
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            "peer h-14 w-full rounded-2xl bg-transparent pt-4 text-[15px] text-ink-900 outline-none placeholder:text-transparent",
            icon ? "pl-11" : "pl-4",
            isPassword || trailing ? "pr-12" : "pr-4",
          )}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            "pointer-events-none absolute top-1/2 -translate-y-1/2 text-[15px] text-ink-500 transition-all duration-200",
            icon ? "left-11" : "left-4",
            "peer-focus:top-[15px] peer-focus:text-[11px] peer-focus:font-semibold peer-focus:tracking-wide peer-focus:text-maroon-600",
            "peer-[:not(:placeholder-shown)]:top-[15px] peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:tracking-wide",
          )}
        >
          {label}
        </label>
        {isPassword ? (
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-xl p-2 text-ink-400 transition hover:bg-maroon-900/5 hover:text-maroon-700"
            aria-label={reveal ? "Hide password" : "Show password"}
          >
            {reveal ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        ) : (
          trailing && <span className="absolute top-1/2 right-3 -translate-y-1/2">{trailing}</span>
        )}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            key="error"
            id={`${inputId}-error`}
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="px-1 pt-1.5 text-[12.5px] font-medium text-maroon-600"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.div key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-1 pt-1.5 text-[12px] text-ink-500">
            {hint}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
});
