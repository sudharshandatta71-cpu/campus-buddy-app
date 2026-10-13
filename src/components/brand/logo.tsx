import { useId } from "react";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c43a50" />
          <stop offset="0.55" stopColor="#7a1526" />
          <stop offset="1" stopColor="#3b0811" />
        </linearGradient>
        <linearGradient id={`${id}-page`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf1" />
          <stop offset="1" stopColor="#ecd9b9" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#${id}-bg)`} />
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="13.25" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="1.5" />
      {/* open book */}
      <path d="M9.5 18.5c5.4-1.9 10.2-1.2 14.5 2.3v16c-4.3-3-9.1-3.7-14.5-2.1z" fill={`url(#${id}-page)`} />
      <path d="M38.5 18.5c-5.4-1.9-10.2-1.2-14.5 2.3v16c4.3-3 9.1-3.7 14.5-2.1z" fill={`url(#${id}-page)`} opacity="0.86" />
      <path d="M24 20.8v16" stroke="#7a1526" strokeOpacity="0.35" strokeWidth="1" />
      {/* spark of insight */}
      <path d="M24 6.5l1.55 4.1 4.1 1.55-4.1 1.55L24 17.8l-1.55-4.1-4.1-1.55 4.1-1.55z" fill="#f0d49a" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-9 drop-shadow-[0_6px_14px_rgba(122,21,38,0.35)]" />
      <span
        className={cn(
          "font-display text-[1.32rem] leading-none font-semibold tracking-tight",
          tone === "dark" ? "text-maroon-900" : "text-beige-50",
        )}
      >
        Campus<span className={tone === "dark" ? "text-maroon-500" : "text-gold-300"}> Buddy</span>
      </span>
    </span>
  );
}
