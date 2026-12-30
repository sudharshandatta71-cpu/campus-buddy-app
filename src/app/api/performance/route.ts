import { getApiUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

type Timeframe = "daily" | "weekly" | "monthly" | "yearly" | "overall";

export type PeriodMetrics = {
  totalActions: number;
  aiSessions: number;
  arenaAttempts: number;
  arenaSolved: number;
  arenaPassRate: number;
  codexItems: number;
  chatMessages: number;
  activeDays: number;
  score: number;
};

export type TrendPoint = { label: string; count: number };
export type ToolUsage = { tool: string; label: string; count: number };
export type TopicPerf = { topic: string; attempted: number; solved: number; passRate: number };
export type Insight = { title: string; detail: string; action?: { label: string; href: string } };

export type PerformanceReport = {
  memberSince: string;
  daysSinceJoin: number;
  streak: { current: number; best: number };
  periods: Record<Timeframe, PeriodMetrics>;
  trends: Record<Timeframe, TrendPoint[]>;
  toolBreakdown: ToolUsage[];
  difficulty: { easy: number; medium: number; hard: number };
  topics: TopicPerf[];
  strengths: Insight[];
  weaknesses: Insight[];
  updatedAt: string;
};

const TOOL_LABEL: Record<string, string> = {
  chat: "AI Chatbot",
  "code-generator": "Code Generator",
  "code-explainer": "Code Explainer",
  "web-studio": "Web Dev Studio",
  summarizer: "Summarizer",
  quiz: "Doc-to-Questions",
  research: "Research Mode",
  learn: "Learn Hub",
  schedule: "Schedule",
  resume: "Resume Builder",
  interview: "Interview Prep",
  career: "Career Mentor",
  jobs: "Jobs & Internships",
  buddy: "Motivational Buddy",
};

const dayKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

function startOfDay(d: Date) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function computeStreaks(days: Set<string>, now: Date): { current: number; best: number } {
  if (days.size === 0) return { current: 0, best: 0 };
  const sorted = [...days].sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(sorted[i - 1] + "T00:00:00Z");
    const cur = Date.parse(sorted[i] + "T00:00:00Z");
    if (Math.round((cur - prev) / 86_400_000) === 1) {
      run++;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  let current = 0;
  const cursor = new Date(startOfDay(now));
  const todayStr = dayKey(cursor);
  if (!days.has(todayStr)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(dayKey(cursor))) {
    current++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return { current, best };
}

function computeScore(m: Omit<PeriodMetrics, "score">): number {
  if (m.totalActions === 0) return 0;
  const activityPts = Math.min(45, m.totalActions * 3);
  const solvedPts = Math.min(35, m.arenaSolved * 8 + (m.arenaAttempts > 0 ? Math.round((m.arenaPassRate / 100) * 10) : 0));
  const consistencyPts = Math.min(20, m.activeDays * 4);
  return Math.min(100, activityPts + solvedPts + consistencyPts);
}

export async function GET() {
  const userId = await getApiUserId();
  if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });

  const admin = createAdminClient();
  const [profileRes, convRes, subRes, codexRes, msgRes] = await Promise.all([
    admin.from("profiles").select("created_at").eq("id", userId).maybeSingle(),
    admin.from("conversations").select("tool, created_at, updated_at").eq("user_id", userId).limit(5000),
    admin.from("arena_submissions").select("problem_id, language, status, passed, total, runtime_ms, created_at").eq("user_id", userId).limit(5000),
    admin.from("codex_nodes").select("kind, language, created_at").eq("user_id", userId).limit(2000),
    admin.from("chat_messages").select("kind, created_at").eq("sender", userId).limit(5000),
  ]);

  const now = new Date();
  const memberSince = (profileRes.data?.created_at as string | undefined) ?? now.toISOString();
  const daysSinceJoin = Math.max(1, Math.floor((Date.now() - new Date(memberSince).getTime()) / 86_400_000) + 1);

  const convs = (convRes.data ?? []) as { tool: string; created_at: string; updated_at?: string }[];
  const subs = (subRes.data ?? []) as { problem_id: number; language: string; status: string; passed: number; total: number; runtime_ms: number | null; created_at: string }[];
  const codex = (codexRes.data ?? []) as { kind: string; language: string | null; created_at: string }[];
  const msgs = (msgRes.data ?? []) as { kind: string; created_at: string }[];

  // Fetch topic/difficulty for attempted arena problems.
  const problemIds = [...new Set(subs.map((s) => s.problem_id))];
  const problemMeta = new Map<number, { difficulty: "easy" | "medium" | "hard"; topic: string }>();
  if (problemIds.length > 0) {
    const { data: probs } = await admin.from("arena_problems").select("id, difficulty, topic").in("id", problemIds.slice(0, 1000));
    for (const p of (probs ?? []) as { id: number; difficulty: "easy" | "medium" | "hard"; topic: string }[]) {
      problemMeta.set(p.id, { difficulty: p.difficulty, topic: p.topic });
    }
  }

  // Unified timeline of timestamps for active day & streak calculations.
  const allEvents = [
    ...convs.map((c) => ({ ts: new Date(c.updated_at || c.created_at), kind: "ai" as const })),
    ...subs.map((s) => ({ ts: new Date(s.created_at), kind: "arena" as const })),
    ...codex.map((c) => ({ ts: new Date(c.created_at), kind: "codex" as const })),
    ...msgs.map((m) => ({ ts: new Date(m.created_at), kind: "chat" as const })),
  ].filter((e) => Number.isFinite(e.ts.getTime()));

  const allDays = new Set(allEvents.map((e) => dayKey(e.ts)));
  const streak = computeStreaks(allDays, now);

  const cutoffs: Record<Timeframe, number> = {
    daily: startOfDay(now),
    weekly: startOfDay(now) - 6 * 86_400_000,
    monthly: startOfDay(now) - 29 * 86_400_000,
    yearly: startOfDay(now) - 364 * 86_400_000,
    overall: 0,
  };

  const periods = {} as Record<Timeframe, PeriodMetrics>;
  (Object.keys(cutoffs) as Timeframe[]).forEach((tf) => {
    const min = cutoffs[tf];
    const cList = convs.filter((c) => new Date(c.updated_at || c.created_at).getTime() >= min);
    const sList = subs.filter((s) => new Date(s.created_at).getTime() >= min);
    const xList = codex.filter((c) => new Date(c.created_at).getTime() >= min);
    const mList = msgs.filter((m) => new Date(m.created_at).getTime() >= min);
    const activeDaySet = new Set([
      ...cList.map((c) => dayKey(new Date(c.updated_at || c.created_at))),
      ...sList.map((s) => dayKey(new Date(s.created_at))),
      ...xList.map((c) => dayKey(new Date(c.created_at))),
      ...mList.map((m) => dayKey(new Date(m.created_at))),
    ]);
    const acceptedSubs = sList.filter((s) => s.status === "accepted");
    const solvedIds = new Set(acceptedSubs.map((s) => s.problem_id));
    const base = {
      totalActions: cList.length + sList.length + xList.length + mList.length,
      aiSessions: cList.length,
      arenaAttempts: sList.length,
      arenaSolved: solvedIds.size,
      arenaPassRate: sList.length ? Math.round((acceptedSubs.length / sList.length) * 100) : 0,
      codexItems: xList.length,
      chatMessages: mList.length,
      activeDays: activeDaySet.size,
    };
    periods[tf] = { ...base, score: computeScore(base) };
  });

  // Trends per timeframe.
  const dailyTrend: TrendPoint[] = Array.from({ length: 8 }, (_, idx) => {
    const hrStart = idx * 3;
    const hrEnd = hrStart + 3;
    const count = allEvents.filter((e) => e.ts.getTime() >= cutoffs.daily && e.ts.getUTCHours() >= hrStart && e.ts.getUTCHours() < hrEnd).length;
    return { label: `${String(hrStart).padStart(2, "0")}h`, count };
  });

  const weeklyTrend: TrendPoint[] = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(startOfDay(now) - (6 - idx) * 86_400_000);
    const k = dayKey(d);
    const count = allEvents.filter((e) => dayKey(e.ts) === k).length;
    return { label: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }), count };
  });

  const monthlyTrend: TrendPoint[] = Array.from({ length: 4 }, (_, idx) => {
    const end = startOfDay(now) - (3 - idx) * 7 * 86_400_000;
    const start = end - 6 * 86_400_000;
    const count = allEvents.filter((e) => e.ts.getTime() >= start && e.ts.getTime() < end + 86_400_000).length;
    return { label: `W${idx + 1}`, count };
  });

  const yearlyTrend: TrendPoint[] = Array.from({ length: 12 }, (_, idx) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - idx), 1));
    const mk = monthKey(d);
    const count = allEvents.filter((e) => monthKey(e.ts) === mk).length;
    return { label: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }), count };
  });

  const yearBuckets = new Map<number, number>();
  for (const e of allEvents) {
    const y = e.ts.getUTCFullYear();
    yearBuckets.set(y, (yearBuckets.get(y) ?? 0) + 1);
  }
  const overallTrend: TrendPoint[] = yearBuckets.size
    ? [...yearBuckets.entries()].sort((a, b) => a[0] - b[0]).map(([y, count]) => ({ label: String(y), count }))
    : [{ label: String(now.getUTCFullYear()), count: 0 }];

  // Tool breakdown (overall).
  const toolCounts = new Map<string, number>();
  for (const c of convs) toolCounts.set(c.tool, (toolCounts.get(c.tool) ?? 0) + 1);
  const toolBreakdown: ToolUsage[] = [...toolCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tool, count]) => ({ tool, label: TOOL_LABEL[tool] ?? tool, count }));

  // Difficulty solved (unique accepted problems).
  const solvedAll = new Set(subs.filter((s) => s.status === "accepted").map((s) => s.problem_id));
  const difficulty = { easy: 0, medium: 0, hard: 0 };
  for (const pid of solvedAll) {
    const diff = problemMeta.get(pid)?.difficulty;
    if (diff) difficulty[diff]++;
  }

  // Topic performance.
  const topicAgg = new Map<string, { attempted: Set<number>; solved: Set<number>; subs: number; accepted: number }>();
  for (const s of subs) {
    const topic = problemMeta.get(s.problem_id)?.topic ?? "General DSA";
    const cur = topicAgg.get(topic) ?? { attempted: new Set<number>(), solved: new Set<number>(), subs: 0, accepted: 0 };
    cur.attempted.add(s.problem_id);
    cur.subs++;
    if (s.status === "accepted") {
      cur.solved.add(s.problem_id);
      cur.accepted++;
    }
    topicAgg.set(topic, cur);
  }
  const topics: TopicPerf[] = [...topicAgg.entries()]
    .map(([topic, t]) => ({
      topic,
      attempted: t.attempted.size,
      solved: t.solved.size,
      passRate: t.subs ? Math.round((t.accepted / t.subs) * 100) : 0,
    }))
    .sort((a, b) => b.attempted - a.attempted || b.passRate - a.passRate);

  // Strengths & Weaknesses derived strictly from real tracked data.
  const strengths: Insight[] = [];
  const weaknesses: Insight[] = [];

  if (streak.best >= 3) {
    strengths.push({ title: "Strong consistency", detail: `You hit a ${streak.best}-day best streak (${streak.current}-day current streak).` });
  }
  if (toolBreakdown.length > 0) {
    const top = toolBreakdown[0];
    strengths.push({ title: `Top tool: ${top.label}`, detail: `${top.count} saved session${top.count === 1 ? "" : "s"} — you actively use it to learn.` });
  }
  if (toolBreakdown.length >= 4) {
    strengths.push({ title: "Well-rounded learner", detail: `You've used ${toolBreakdown.length} different AI study tools.` });
  }
  if (codex.length >= 3) {
    strengths.push({ title: "Hands-on coder", detail: `${codex.length} files/folders created in your Codex workspace.` });
  }
  const strongTopics = topics.filter((t) => t.solved >= 1 && t.passRate >= 60).slice(0, 2);
  for (const t of strongTopics) {
    strengths.push({ title: `Strong in ${t.topic}`, detail: `${t.solved}/${t.attempted} problems solved (${t.passRate}% pass rate).` });
  }
  if (periods.overall.arenaPassRate >= 60 && periods.overall.arenaAttempts >= 3) {
    strengths.push({ title: "High code accuracy", detail: `${periods.overall.arenaPassRate}% of your Arena submissions pass all tests.` });
  }

  // Weaknesses & actionable suggestions.
  if (periods.weekly.activeDays < 3) {
    weaknesses.push({
      title: "Low weekly consistency",
      detail: `Only ${periods.weekly.activeDays} active day${periods.weekly.activeDays === 1 ? "" : "s"} in the last 7 days. Short daily sessions beat cramming.`,
      action: { label: "Make a schedule", href: "/schedule" },
    });
  }
  if (periods.overall.arenaAttempts === 0) {
    weaknesses.push({
      title: "No coding practice yet",
      detail: "You haven't submitted any solutions in the Programming Arena yet.",
      action: { label: "Open Arena", href: "/arena" },
    });
  } else {
    const weakTopics = topics.filter((t) => t.passRate < 50).slice(0, 2);
    for (const t of weakTopics) {
      weaknesses.push({
        title: `Needs work: ${t.topic}`,
        detail: `${t.passRate}% pass rate across ${t.attempted} problem${t.attempted === 1 ? "" : "s"}. Review the approach tab and retry.`,
        action: { label: "Practice topic", href: "/arena" },
      });
    }
    const tleCount = subs.filter((s) => s.status === "time_limit").length;
    if (tleCount >= 2) {
      weaknesses.push({
        title: "Time complexity issues",
        detail: `${tleCount} submissions hit Time Limit Exceeded — practice optimizing loops and using hash maps/two pointers.`,
        action: { label: "Explain code", href: "/code-explainer" },
      });
    }
    const ceCount = subs.filter((s) => s.status === "compile_error").length;
    if (ceCount >= 2) {
      weaknesses.push({
        title: "Syntax & compile errors",
        detail: `${ceCount} submissions had compilation errors. Test with sample inputs before submitting.`,
        action: { label: "Code Generator", href: "/code-generator" },
      });
    }
  }
  if (!toolCounts.has("quiz") && !toolCounts.has("summarizer")) {
    weaknesses.push({
      title: "Active recall untapped",
      detail: "Try summarizing notes and testing yourself with Doc-to-Questions to retain topics faster.",
      action: { label: "Try Quiz", href: "/quiz" },
    });
  }
  if (difficulty.medium === 0 && difficulty.hard === 0 && difficulty.easy > 0) {
    weaknesses.push({
      title: "Stick to comfort level",
      detail: "You've solved Easy problems only — try stepping up to a Medium problem next.",
      action: { label: "Try Medium", href: "/arena" },
    });
  }

  if (strengths.length === 0) {
    strengths.push({
      title: "Getting started",
      detail: "Complete a few chats, summaries, or Arena problems and your strengths will automatically appear here.",
    });
  }

  const report: PerformanceReport = {
    memberSince,
    daysSinceJoin,
    streak,
    periods,
    trends: {
      daily: dailyTrend,
      weekly: weeklyTrend,
      monthly: monthlyTrend,
      yearly: yearlyTrend,
      overall: overallTrend,
    },
    toolBreakdown,
    difficulty,
    topics: topics.slice(0, 12),
    strengths: strengths.slice(0, 6),
    weaknesses: weaknesses.slice(0, 6),
    updatedAt: now.toISOString(),
  };

  return Response.json(report);
}
