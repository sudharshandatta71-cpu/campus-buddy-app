"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "text-white bg-[linear-gradient(135deg,var(--color-maroon-500),var(--color-maroon-700)_55%,var(--color-maroon-900))] shadow-[0_10px_30px_-10px_rgb(122_21_38/0.7),inset_0_1px_0_rgb(255_255_255/0.18)] hover:shadow-[0_16px_36px_-10px_rgb(122_21_38/0.8),inset_0_1px_0_rgb(255_255_255/0.22)] hover:brightness-110",
  secondary:
    "bg-beige-50 text-maroon-900 border border-maroon-900/12 shadow-soft hover:border-maroon-900/25 hover:bg-white",
  outline: "border border-maroon-700/30 text-maroon-800 hover:bg-maroon-700/5 hover:border-maroon-700/50",
  ghost: "text-ink-700 hover:bg-maroon-900/6 hover:text-maroon-900",
  danger: "bg-maroon-50 text-maroon-700 border border-maroon-200 hover:bg-maroon-100",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] rounded-xl gap-1.5",
  md: "h-11 px-5 text-sm rounded-2xl gap-2",
  lg: "h-13 px-7 text-[15px] rounded-2xl gap-2.5",
  icon: "size-10 rounded-xl",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  shimmer?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, shimmer, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "group/btn relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden font-semibold whitespace-nowrap transition-all duration-300 select-none",
        "focus-visible:ring-4 focus-visible:ring-maroon-500/25 focus-visible:outline-none active:scale-[0.98]",
        "disabled:pointer-events-none disabled:opacity-55",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {(shimmer ?? variant === "primary") && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shimmer bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
      )}
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
