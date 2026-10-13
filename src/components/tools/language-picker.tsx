"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronUp, CodeXml, Search } from "lucide-react";
import { LANGUAGES, type Language } from "@/lib/ai/catalog";
import { cn } from "@/lib/utils";

export function LanguagePicker({ value, onChange }: { value: Language; onChange: (l: Language) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtered = LANGUAGES.filter((l) => l.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-[13px] font-bold transition-all duration-200",
          open
            ? "border-maroon-600 bg-maroon-700 text-beige-50 shadow-[0_6px_16px_-6px_rgb(122_21_38/0.8)]"
            : "border-maroon-900/15 bg-maroon-50 text-maroon-800 hover:border-maroon-500/40",
        )}
      >
        <CodeXml className="size-4" />
        {value}
        <ChevronUp className={cn("size-3.5 transition-transform duration-300", !open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute bottom-full left-0 z-30 mb-3 w-[min(92vw,420px)] origin-bottom-left overflow-hidden rounded-3xl border border-maroon-900/12 bg-beige-50/95 shadow-lift backdrop-blur-xl"
          >
            <div className="flex items-center gap-2 border-b border-maroon-900/8 px-4 py-3">
              <Search className="size-4 text-ink-400" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered[0]) {
                    e.preventDefault();
                    onChange(filtered[0]);
                    setOpen(false);
                  }
                }}
                placeholder="Search languages…"
                className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-400"
              />
            </div>
            <ul role="listbox" className="scroll-thin grid max-h-72 grid-cols-2 gap-1 overflow-y-auto p-2 sm:grid-cols-3">
              {filtered.map((l) => (
                <li key={l}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={l === value}
                    onClick={() => {
                      onChange(l);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-1 rounded-xl px-3 py-2 text-left text-[13px] font-semibold transition",
                      l === value ? "bg-maroon-700 text-beige-50" : "text-ink-700 hover:bg-maroon-900/6 hover:text-maroon-900",
                    )}
                  >
                    <span className="truncate">{l}</span>
                    {l === value && <Check className="size-3.5 shrink-0" />}
                  </button>
                </li>
              ))}
              {!filtered.length && <li className="col-span-full px-3 py-6 text-center text-[13px] text-ink-500">No match</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
