"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { ToolHeader } from "@/components/tools/tool-page";
import type { PerformanceReport } from "@/app/api/performance/route";
import { cn } from "@/lib/utils";

type Timeframe = "daily" | "weekly" | "monthly" | "yearly" | "overall";

const TABS: { id: Timeframe; label: string; hint: string }[] = [
  { id: "daily", label: "Daily", hint: "Today (UTC)" },
  { id: "weekly", label: "Weekly", hint: "Last 7 days" },
  { id: "monthly", label: "Monthly", hint: "Last 30 days" },
  { id: "yearly", label: "Yearly", hint: "Last 12 months" },
  { id: "overall", label: "Overall", hint: "Since account creation" },
];

export function PerformanceTool() {
  const [data, setData] = useState<PerformanceReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Timeframe>("overall");

  useEffect(() => {
    let active = true;
    fetch("/api/performance")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Couldn't load performance data.");
        return j as PerformanceReport;
      })
      .then((report) => {
        if (active) setData(report);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Couldn't load performance data.");
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8">
        <ToolHeader icon={TrendingUp} title="Performance" subtitle="Daily, weekly, monthly, yearly & overall tracking with strengths and weaknesses" />
        <p className="mt-8 rounded-2xl border border-maroon-500/25 bg-maroon-50 p-5 text-[14px] text-maroon-800">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8">
        <ToolHeader icon={TrendingUp} title="Performance" subtitle="Daily, weekly, monthly, yearly & overall tracking with strengths and weaknesses" />
        <div className="mt-12 flex items-center justify-center gap-2 text-[14px] text-ink-500">
          <Loader2 className="size-5 animate-spin text-maroon-600" /> Loading your performance…
        </div>
      </div>
    );
  }

  const m = data.periods[tab];
  const trend = data.trends[tab];
  const maxTrend = Math.max(1, ...trend.map((t) => t.count));
  const maxTool = Math.max(1, ...data.toolBreakdown.map((t) => t.count));
  const joined = new Date(data.memberSince).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
      <ToolHeader
        icon={TrendingUp}
        title="Performance"
        subtitle={`Tracking your progress since ${joined} (${data.daysSinceJoin} day${data.daysSinceJoin === 1 ? "" : "s"} ago)`}
      />

      {/* Timeframe selector */}
      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-maroon-900/10 bg-beige-50/90 p-1.5 shadow-soft">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "relative cursor-pointer rounded-xl px-4 py-2 text-[13.5px] font-semibold transition",
              tab === t.id ? "bg-maroon-700 text-beige-50 shadow-soft" : "text-ink-600 hover:bg-maroon-900/6 hover:text-maroon-900",
            )}
          >
            {t.label}
          </button>
        ))}
        <span className="ml-auto hidden pr-3 text-[12px] font-medium text-ink-500 sm:inline">{TABS.find((t) => t.id === tab)?.hint}</span>
      </div>

      {/* KPI Cards */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[24px] border border-maroon-900/10 bg-gradient-to-br from-maroon-700 to-maroon-900 p-5 text-beige-50 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold tracking-[0.14em] text-beige-200/80 uppercase">Performance Score</span>
            <Sparkles className="size-4 text-gold-300" />
          </div>
          <p className="mt-2 font-display text-4xl font-semibold">{m.score}<span className="text-lg text-beige-200/70">/100</span></p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-[width] duration-500" style={{ width: `${m.score}%` }} />
          </div>
        </div>

        <div className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-[11.5px] font-bold tracking-[0.14em] uppercase">Total Activity</span>
            <Activity className="size-4 text-maroon-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-maroon-900">{m.totalActions}</p>
          <p className="mt-1 text-[12.5px] text-ink-500">{m.aiSessions} AI · {m.arenaAttempts} Arena · {m.codexItems} Codex · {m.chatMessages} Chat</p>
        </div>

        <div className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-[11.5px] font-bold tracking-[0.14em] uppercase">Arena Accuracy</span>
            <Target className="size-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-maroon-900">{m.arenaSolved} solved</p>
          <p className="mt-1 text-[12.5px] text-ink-500">{m.arenaAttempts ? `${m.arenaPassRate}% pass rate (${m.arenaAttempts} runs)` : "No Arena runs in this period"}</p>
        </div>

        <div className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <div className="flex items-center justify-between text-ink-500">
            <span className="text-[11.5px] font-bold tracking-[0.14em] uppercase">Streak &amp; Days</span>
            <Flame className="size-4 text-gold-500" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-maroon-900">{data.streak.current}d <span className="text-base font-medium text-ink-500">streak</span></p>
          <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-500">
            <CalendarDays className="size-3.5" /> Best {data.streak.best}d · {m.activeDays} active day{m.activeDays === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Activity Trend + Difficulty */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <h2 className="font-display text-lg font-semibold text-maroon-900">{TABS.find((t) => t.id === tab)?.label} Activity Trend</h2>
          <div className="mt-5 flex h-44 items-end gap-2 sm:gap-3">
            {trend.map((pt, i) => {
              const pct = Math.max(pt.count > 0 ? 10 : 3, Math.round((pt.count / maxTrend) * 100));
              return (
                <div key={pt.label + i} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[11px] font-bold text-maroon-800 tabular-nums">{pt.count > 0 ? pt.count : ""}</span>
                  <div className="flex h-32 w-full items-end">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${pct}%` }}
                      transition={{ duration: 0.45, delay: i * 0.03 }}
                      className={cn(
                        "w-full rounded-t-xl",
                        pt.count > 0 ? "bg-gradient-to-t from-maroon-700 to-maroon-400" : "bg-maroon-900/10",
                      )}
                      title={`${pt.label}: ${pt.count}`}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-ink-500">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <h2 className="font-display text-lg font-semibold text-maroon-900">Arena Problems Solved</h2>
          <div className="mt-5 space-y-4">
            {[
              { label: "Easy", count: data.difficulty.easy, color: "bg-emerald-500" },
              { label: "Medium", count: data.difficulty.medium, color: "bg-amber-500" },
              { label: "Hard", count: data.difficulty.hard, color: "bg-maroon-600" },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-[13px] font-semibold">
                  <span className="text-ink-800">{row.label}</span>
                  <span className="tabular-nums text-ink-600">{row.count}</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-maroon-900/8">
                  <div
                    className={cn("h-full rounded-full transition-[width] duration-500", row.color)}
                    style={{ width: `${Math.min(100, row.count > 0 ? Math.max(8, (row.count / 25) * 100) : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <Link href="/arena" className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-bold text-maroon-700 hover:underline">
            Go to Programming Arena <ArrowRight className="size-4" />
          </Link>
        </section>
      </div>

      {/* Strengths & Weaknesses */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-[24px] border border-emerald-200 bg-emerald-50/60 p-5 shadow-soft">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-emerald-900">
            <CheckCircle2 className="size-5 text-emerald-600" /> Your Strengths
          </h2>
          <ul className="mt-4 space-y-2.5">
            {data.strengths.map((s, i) => (
              <li key={i} className="rounded-2xl border border-emerald-200/80 bg-white/85 p-3.5">
                <p className="text-[13.5px] font-bold text-emerald-900">{s.title}</p>
                <p className="mt-0.5 text-[12.5px] text-ink-600">{s.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[24px] border border-maroon-900/12 bg-maroon-50/55 p-5 shadow-soft">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-maroon-900">
            <AlertTriangle className="size-5 text-maroon-600" /> Weaknesses &amp; Focus Areas
          </h2>
          {data.weaknesses.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-white/80 p-4 text-[13.5px] text-ink-600">No weak spots detected right now — keep up the great consistency!</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data.weaknesses.map((w, i) => (
                <li key={i} className="flex items-start justify-between gap-3 rounded-2xl border border-maroon-900/10 bg-white/85 p-3.5">
                  <div>
                    <p className="text-[13.5px] font-bold text-maroon-900">{w.title}</p>
                    <p className="mt-0.5 text-[12.5px] text-ink-600">{w.detail}</p>
                  </div>
                  {w.action && (
                    <Link
                      href={w.action.href}
                      className="shrink-0 rounded-xl bg-maroon-700 px-3 py-1.5 text-[11.5px] font-bold text-beige-50 hover:bg-maroon-800"
                    >
                      {w.action.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Tool Breakdown & Arena Topics */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <h2 className="font-display text-lg font-semibold text-maroon-900">Tool Usage (Overall)</h2>
          {data.toolBreakdown.length === 0 ? (
            <p className="mt-4 text-[13px] text-ink-500">Start using any study tool to see your breakdown here.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.toolBreakdown.map((t) => (
                <li key={t.tool}>
                  <div className="flex items-center justify-between text-[13px]">
                    <Link href={`/${t.tool}`} className="font-semibold text-ink-800 hover:text-maroon-700">
                      {t.label}
                    </Link>
                    <span className="font-mono text-[12px] text-ink-500">{t.count}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-maroon-900/8">
                    <div className="h-full rounded-full bg-gradient-to-r from-maroon-500 to-gold-500" style={{ width: `${(t.count / maxTool) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft">
          <h2 className="font-display text-lg font-semibold text-maroon-900">Arena Topics Mastery</h2>
          {data.topics.length === 0 ? (
            <p className="mt-4 text-[13px] text-ink-500">Submit a solution in the Programming Arena to track topic-by-topic strengths and weaknesses.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data.topics.map((t) => (
                <li key={t.topic} className="flex items-center justify-between rounded-xl bg-white/80 px-3.5 py-2.5 text-[13px]">
                  <span className="font-semibold text-ink-800">{t.topic}</span>
                  <span className="flex items-center gap-3 tabular-nums">
                    <span className="text-ink-500">{t.solved}/{t.attempted}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", t.passRate >= 60 ? "bg-emerald-100 text-emerald-800" : "bg-maroon-100 text-maroon-800")}>
                      {t.passRate}%
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
