"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { CheckCircle2, ChevronLeft, ChevronRight, CircleDashed, Search, Shuffle, Swords, Trophy } from "lucide-react";
import { ToolHeader } from "@/components/tools/tool-page";
import { createClient } from "@/lib/supabase/client";
import { ARENA_TOPICS, DIFFICULTY_STYLE, PER_DIFFICULTY, type Difficulty } from "@/lib/arena/meta";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

type Row = { id: number; title: string; difficulty: Difficulty; topic: string; tags: string[] };
type Stat = { difficulty: Difficulty; solved: number; attempted: number };
type StatusFilter = "all" | "solved" | "attempted" | "todo";

const PAGE = 50;

function Ring({ solved, total }: { solved: Record<Difficulty, number>; total: number }) {
  const sum = solved.easy + solved.medium + solved.hard;
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="9" className="text-maroon-900/8" />
        {(["easy", "medium", "hard"] as Difficulty[]).map((d) => {
          const len = (solved[d] / total) * c;
          const el = (
            <motion.circle
              key={d}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={DIFFICULTY_STYLE[d].ring}
              strokeWidth="9"
              strokeLinecap="round"
              initial={{ strokeDasharray: `0 ${c}` }}
              animate={{ strokeDasharray: `${len} ${c}` }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              style={{ strokeDashoffset: -offset }}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display text-3xl font-semibold text-maroon-900">{sum}</p>
          <p className="text-[11px] font-semibold text-ink-500">/ {total.toLocaleString()} solved</p>
        </div>
      </div>
    </div>
  );
}

export function ArenaList() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [difficulty, setDifficulty] = useState<"all" | Difficulty>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [topic, setTopic] = useState("");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [count, setCount] = useState(0);
  const [stats, setStats] = useState<Stat[]>([]);
  const [mine, setMine] = useState<Map<number, boolean>>(new Map());
  const [catalogTotal, setCatalogTotal] = useState(PER_DIFFICULTY * 3);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  // Your progress.
  useEffect(() => {
    void (async () => {
      const [{ data: s }, { data: m }, { count: total }] = await Promise.all([
        supabase.rpc("arena_stats"),
        supabase.rpc("arena_my_status"),
        supabase.from("arena_problems").select("id", { count: "exact", head: true }),
      ]);
      setStats((s ?? []) as Stat[]);
      setMine(new Map(((m ?? []) as { problem_id: number; solved: boolean }[]).map((x) => [x.problem_id, x.solved])));
      if (total) setCatalogTotal(total);
    })();
  }, [supabase]);

  // The page of problems.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let q = supabase.from("arena_problems").select("id, title, difficulty, topic, tags", { count: "exact" }).order("id");
      if (difficulty !== "all") q = q.eq("difficulty", difficulty);
      if (topic) q = q.eq("topic", topic);
      if (debounced) q = /^\d+$/.test(debounced) ? q.eq("id", Number(debounced)) : q.ilike("title", `%${debounced.replace(/[%_]/g, "")}%`);
      const solvedIds = [...mine].filter(([, s]) => s).map(([id]) => id);
      const attemptedIds = [...mine].filter(([, s]) => !s).map(([id]) => id);
      if (status === "solved") q = q.in("id", solvedIds.length ? solvedIds : [-1]);
      if (status === "attempted") q = q.in("id", attemptedIds.length ? attemptedIds : [-1]);
      if (status === "todo" && mine.size) q = q.not("id", "in", `(${[...mine.keys()].join(",")})`);
      const { data, count: c } = await q.range(page * PAGE, page * PAGE + PAGE - 1);
      if (cancelled) return;
      setRows((data ?? []) as Row[]);
      setCount(c ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, difficulty, topic, debounced, status, page, mine]);

  const solved = useMemo(() => {
    const out: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };
    stats.forEach((s) => (out[s.difficulty] = Number(s.solved)));
    return out;
  }, [stats]);

  const pick = async () => {
    let q = supabase.from("arena_problems").select("id", { count: "exact", head: true });
    if (difficulty !== "all") q = q.eq("difficulty", difficulty);
    const { count: c } = await q;
    if (!c) return;
    const offset = Math.floor(Math.random() * c);
    let q2 = supabase.from("arena_problems").select("id").order("id");
    if (difficulty !== "all") q2 = q2.eq("difficulty", difficulty);
    const { data } = await q2.range(offset, offset);
    if (data?.[0]) router.push(`/arena/${data[0].id}`);
  };

  const pages = Math.max(1, Math.ceil(count / PAGE));
  const set = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(0);
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader icon={Swords} title="Programming Arena" subtitle="2,250 DSA problems · solve in 17 languages · judged on hidden tests" />

      {/* Progress */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-6 rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-5 shadow-soft">
          <Ring solved={solved} total={catalogTotal} />
          <div className="space-y-2.5">
            {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
              <div key={d} className="w-44">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className={cn("font-bold", DIFFICULTY_STYLE[d].text)}>{DIFFICULTY_STYLE[d].label}</span>
                  <span className="font-semibold text-ink-700">
                    {solved[d]}
                    <span className="text-ink-400">/{PER_DIFFICULTY}</span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-maroon-900/8">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: DIFFICULTY_STYLE[d].ring }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(solved[d] / PER_DIFFICULTY) * 100}%` }}
                    transition={{ duration: 1 }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-maroon-700 via-maroon-800 to-maroon-950 p-6 text-beige-50 shadow-glow">
          <div className="absolute -top-16 -right-10 size-56 rounded-full bg-gold-400/20 blur-3xl" />
          <Trophy className="size-7 text-gold-300" />
          <h2 className="mt-3 font-display text-2xl font-semibold">Practise DSA like a pro</h2>
          <p className="mt-1 max-w-xl text-[14px] text-beige-200/80">
            Read the problem, write your solution in any of 17 languages, run it on the samples, then submit — it&apos;s judged on hidden test
            cases and every accepted problem counts towards your solved total.
          </p>
          <button
            onClick={pick}
            className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gold-400 px-4 py-2.5 text-[13.5px] font-bold text-maroon-950 transition hover:brightness-105"
          >
            <Shuffle className="size-4" /> Pick a random {difficulty === "all" ? "" : DIFFICULTY_STYLE[difficulty].label.toLowerCase() + " "}problem
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <div className="flex rounded-2xl border border-maroon-900/10 bg-white/70 p-1">
          {(["all", "easy", "medium", "hard"] as const).map((d) => (
            <button
              key={d}
              onClick={() => set(setDifficulty)(d)}
              className={cn(
                "relative cursor-pointer rounded-xl px-3.5 py-1.5 text-[13px] font-bold transition",
                difficulty === d ? "text-beige-50" : d === "all" ? "text-ink-600 hover:text-maroon-800" : DIFFICULTY_STYLE[d].text,
              )}
            >
              {difficulty === d && <motion.span layoutId="arena-diff" className="absolute inset-0 rounded-xl bg-maroon-700" />}
              <span className="relative">{d === "all" ? "All" : DIFFICULTY_STYLE[d].label}</span>
            </button>
          ))}
        </div>
        <select
          value={status}
          onChange={(e) => set(setStatus)(e.target.value as StatusFilter)}
          className="h-10 cursor-pointer rounded-2xl border border-maroon-900/10 bg-white/70 px-3 text-[13px] font-semibold text-ink-700"
          aria-label="Status"
        >
          <option value="all">All status</option>
          <option value="solved">Solved</option>
          <option value="attempted">Attempted</option>
          <option value="todo">Todo</option>
        </select>
        <select
          value={topic}
          onChange={(e) => set(setTopic)(e.target.value)}
          className="h-10 cursor-pointer rounded-2xl border border-maroon-900/10 bg-white/70 px-3 text-[13px] font-semibold text-ink-700"
          aria-label="Topic"
        >
          <option value="">All topics</option>
          {ARENA_TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <label className="relative ml-auto min-w-[240px] flex-1 sm:max-w-sm">
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
          <input
            value={query}
            onChange={(e) => set(setQuery)(e.target.value)}
            placeholder="Search problems or #number"
            className="h-10 w-full rounded-2xl border border-maroon-900/10 bg-white/80 pr-3 pl-10 text-[13.5px] outline-none focus:border-maroon-500/40 focus:ring-4 focus:ring-maroon-500/10"
          />
        </label>
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-[24px] border border-maroon-900/10 bg-beige-50/85 shadow-soft">
        <div className="grid grid-cols-[44px_1fr_110px] gap-3 border-b border-maroon-900/8 px-4 py-3 text-[11.5px] font-bold tracking-[0.12em] text-ink-500 uppercase sm:grid-cols-[44px_1fr_200px_110px]">
          <span>Status</span>
          <span>Title</span>
          <span className="hidden sm:block">Topic</span>
          <span>Difficulty</span>
        </div>
        {rows === null ? (
          <div className="space-y-px">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse bg-maroon-900/[0.03]" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-14 text-center text-[14px] text-ink-500">
            {catalogTotal === 0 ? "The problem set is being prepared — check back in a minute." : "No problems match these filters."}
          </p>
        ) : (
          rows.map((r, i) => {
            const s = mine.get(r.id);
            return (
              <Link
                key={r.id}
                href={`/arena/${r.id}`}
                prefetch={false}
                className={cn(
                  "grid grid-cols-[44px_1fr_110px] items-center gap-3 px-4 py-2.5 text-[14px] transition hover:bg-maroon-700/[0.05] sm:grid-cols-[44px_1fr_200px_110px]",
                  i % 2 === 1 && "bg-maroon-900/[0.02]",
                )}
              >
                <span>
                  {s === true ? (
                    <CheckCircle2 className="size-[18px] text-emerald-600" aria-label="Solved" />
                  ) : s === false ? (
                    <CircleDashed className="size-[18px] text-amber-600" aria-label="Attempted" />
                  ) : null}
                </span>
                <span className="min-w-0 truncate font-semibold text-ink-900">
                  <span className="mr-2 font-mono text-[12.5px] text-ink-400">{r.id}.</span>
                  {r.title}
                </span>
                <span className="hidden truncate text-[13px] text-ink-500 sm:block">{r.topic}</span>
                <span className={cn("text-[13px] font-bold", DIFFICULTY_STYLE[r.difficulty].text)}>{DIFFICULTY_STYLE[r.difficulty].label}</span>
              </Link>
            );
          })
        )}
      </div>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between text-[13px] text-ink-600">
        <span>
          {count.toLocaleString()} problem{count === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="grid size-9 cursor-pointer place-items-center rounded-xl border border-maroon-900/10 bg-white/70 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="font-semibold">
            Page {page + 1} of {pages}
          </span>
          <button
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="grid size-9 cursor-pointer place-items-center rounded-xl border border-maroon-900/10 bg-white/70 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
