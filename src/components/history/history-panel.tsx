"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { History, MessageSquareText, Plus, Search, Trash2, X } from "lucide-react";
import {
  HISTORY_EVENT,
  TOOL_LABELS,
  deleteConversation,
  searchHistory,
  type HistoryItem,
  type ToolSlug,
} from "@/lib/history";
import { cn } from "@/lib/utils";

function groupLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(d)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "Previous 7 days";
  if (days < 30) return "Previous 30 days";
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function timeLabel(iso: string) {
  const d = new Date(iso);
  const sameDay = new Date().toDateString() === d.toDateString();
  return sameDay
    ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"));
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="rounded bg-gold-300/70 px-0.5 text-ink-950">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** Searchable list of saved conversations. `tool` scopes it; null searches every tool. */
export function HistoryList({
  tool,
  currentId,
  onSelect,
  autoFocus,
  footer,
}: {
  tool: ToolSlug | null;
  currentId?: string | null;
  onSelect: (item: HistoryItem) => void;
  autoFocus?: boolean;
  footer?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"tool" | "all">(tool ? "tool" : "all");
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const reqId = useRef(0);

  const effectiveTool = scope === "tool" ? tool : null;

  const refresh = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const rows = await searchHistory(query, effectiveTool);
      if (id === reqId.current) {
        setItems(rows);
        setError(false);
      }
    } catch {
      if (id === reqId.current) setError(true);
    }
  }, [query, effectiveTool]);

  useEffect(() => {
    const t = setTimeout(refresh, query ? 220 : 0);
    return () => clearTimeout(t);
  }, [refresh, query]);

  useEffect(() => {
    window.addEventListener(HISTORY_EVENT, refresh);
    return () => window.removeEventListener(HISTORY_EVENT, refresh);
  }, [refresh]);

  const groups = useMemo(() => {
    const map = new Map<string, HistoryItem[]>();
    (items ?? []).forEach((it) => {
      const label = groupLabel(it.updated_at);
      map.set(label, [...(map.get(label) ?? []), it]);
    });
    return [...map.entries()];
  }, [items]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 px-4 pt-1 pb-3">
        <label className="flex h-11 items-center gap-2.5 rounded-2xl border border-maroon-900/12 bg-white/85 px-3.5 transition focus-within:border-maroon-500/50 focus-within:shadow-[0_0_0_4px_rgb(176_42_62/0.08)]">
          <Search className="size-4 shrink-0 text-ink-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus={autoFocus}
            placeholder={effectiveTool ? `Search ${TOOL_LABELS[effectiveTool]} history…` : "Search all your chats…"}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-ink-900 outline-none placeholder:text-ink-400"
            aria-label="Search history"
          />
          {query && (
            <button onClick={() => setQuery("")} className="rounded-lg p-1 text-ink-400 hover:text-maroon-700" aria-label="Clear search">
              <X className="size-3.5" />
            </button>
          )}
        </label>
        {tool && (
          <div className="grid grid-cols-2 rounded-xl border border-maroon-900/10 bg-maroon-900/[0.04] p-0.5 text-[12px] font-semibold">
            {(["tool", "all"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={cn(
                  "h-8 cursor-pointer rounded-[10px] transition-colors",
                  scope === s ? "bg-white text-maroon-800 shadow-soft" : "text-ink-500 hover:text-maroon-800",
                )}
              >
                {s === "tool" ? "This tool" : "All tools"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        {items === null && !error ? (
          <div className="space-y-2 px-1.5 pt-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-maroon-900/[0.05]" />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-center text-[13px] text-ink-500">Couldn&apos;t load your history. Check your connection.</p>
        ) : items && items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-maroon-50 text-maroon-600">
              <MessageSquareText className="size-5" />
            </span>
            <p className="mt-3 text-[14px] font-semibold text-ink-800">{query ? "No matches" : "No history yet"}</p>
            <p className="mt-1 text-[12.5px] text-ink-500">
              {query ? "Try different words." : "Your conversations are saved here automatically."}
            </p>
          </div>
        ) : (
          groups.map(([label, rows]) => (
            <div key={label} className="mb-3">
              <p className="px-3 pt-2 pb-1.5 text-[10.5px] font-bold tracking-[0.16em] text-ink-400 uppercase">{label}</p>
              <ul className="space-y-1">
                {rows.map((it) => (
                  <li key={it.id} className="group relative">
                    <button
                      onClick={() => onSelect(it)}
                      className={cn(
                        "w-full cursor-pointer rounded-2xl px-3 py-2.5 pr-10 text-left transition-colors",
                        it.id === currentId ? "bg-maroon-700 text-beige-50" : "hover:bg-maroon-900/[0.05]",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className={cn("min-w-0 flex-1 truncate text-[13.5px] font-semibold", it.id === currentId ? "text-beige-50" : "text-ink-900")}>
                          <Highlight text={it.title} query={query} />
                        </span>
                        <span className={cn("shrink-0 text-[11px]", it.id === currentId ? "text-beige-200/80" : "text-ink-400")}>
                          {timeLabel(it.updated_at)}
                        </span>
                      </span>
                      {!effectiveTool && (
                        <span
                          className={cn(
                            "mt-1 inline-block rounded-full px-2 py-px text-[10px] font-bold",
                            it.id === currentId ? "bg-white/15 text-beige-100" : "bg-maroon-50 text-maroon-700",
                          )}
                        >
                          {TOOL_LABELS[it.tool]}
                        </span>
                      )}
                      {query && it.snippet && (
                        <span className={cn("mt-1 line-clamp-2 block text-[12px] leading-snug", it.id === currentId ? "text-beige-200/90" : "text-ink-500")}>
                          …<Highlight text={it.snippet.replace(/\s+/g, " ")} query={query} />…
                        </span>
                      )}
                    </button>
                    {confirmId === it.id ? (
                      <span className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-1 rounded-xl bg-white p-1 shadow-lift">
                        <button
                          onClick={async () => {
                            setConfirmId(null);
                            setItems((all) => all?.filter((x) => x.id !== it.id) ?? null);
                            await deleteConversation(it.id);
                          }}
                          className="rounded-lg bg-maroon-600 px-2 py-1 text-[11px] font-bold text-white"
                        >
                          Delete
                        </button>
                        <button onClick={() => setConfirmId(null)} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-600">
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        onClick={() => setConfirmId(it.id)}
                        className={cn(
                          "absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100",
                          it.id === currentId ? "text-beige-200 hover:bg-white/15" : "text-ink-400 hover:bg-maroon-50 hover:text-maroon-700",
                        )}
                        aria-label={`Delete ${it.title}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
      {footer}
    </div>
  );
}

/** Slide-over history drawer used inside each tool. */
export function HistoryDrawer({
  open,
  onClose,
  tool,
  currentId,
  onSelect,
  onNew,
}: {
  open: boolean;
  onClose: () => void;
  tool: ToolSlug;
  currentId?: string | null;
  onSelect: (item: HistoryItem) => void;
  onNew: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[60] bg-maroon-950/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="fixed inset-y-0 right-0 z-[61] flex w-[380px] max-w-[92vw] flex-col border-l border-maroon-900/10 bg-beige-50 shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            aria-label="History"
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-maroon-900">
                <History className="size-5 text-maroon-600" /> History
              </h2>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    onNew();
                    onClose();
                  }}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-maroon-700 px-3 text-[12.5px] font-semibold text-beige-50 hover:bg-maroon-800"
                >
                  <Plus className="size-4" /> New
                </button>
                <button onClick={onClose} className="grid size-9 place-items-center rounded-xl text-ink-500 hover:bg-maroon-900/5" aria-label="Close history">
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <HistoryList
              tool={tool}
              currentId={currentId}
              autoFocus
              onSelect={(it) => {
                onSelect(it);
                onClose();
              }}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Ctrl/Cmd+K palette that searches every tool's history. */
export function GlobalHistorySearch({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (it: HistoryItem) => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-start justify-center bg-maroon-950/35 px-4 pt-[10vh] backdrop-blur-[3px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 460, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[min(70vh,620px)] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-maroon-900/10 bg-beige-50 pt-4 shadow-2xl"
            role="dialog"
            aria-label="Search all chats"
          >
            <HistoryList
              tool={null}
              autoFocus
              onSelect={(it) => {
                onSelect(it);
                onClose();
              }}
              footer={
                <p className="border-t border-maroon-900/8 px-5 py-2.5 text-[11.5px] text-ink-400">
                  Searches every chat, summary and question set · <kbd className="font-mono">Esc</kbd> to close
                </p>
              }
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function HistoryButton({ onClick, compact }: { onClick: () => void; compact?: boolean }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-maroon-900/12 bg-white/70 px-3 text-[13px] font-semibold text-maroon-800 shadow-soft transition hover:bg-white"
      aria-label="Open history"
    >
      <History className="size-4" />
      {!compact && <span className="hidden sm:inline">History</span>}
    </button>
  );
}

