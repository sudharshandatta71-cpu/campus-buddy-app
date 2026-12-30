"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Award,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  CircleAlert,
  Clock,
  Compass,
  Download,
  Flag,
  FolderGit2,
  Loader2,
  Printer,
  Sparkles,
  Square,
  Sun,
  Wand2,
} from "lucide-react";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { AttachFile } from "@/components/docs/attach-file";
import { useJsonStream } from "@/components/docs/use-json-stream";
import { Button } from "@/components/ui/button";
import { Panel, ToolHeader } from "@/components/tools/tool-page";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";
import { toPayload } from "@/lib/documents/payload";
import { cn, downloadText } from "@/lib/utils";

type Step = { title: string; what: string; why: string; how: string; duration: string };
type Phase = { name: string; duration: string; objective: string; why: string; steps: Step[]; milestone: string };
type Roadmap = {
  goal: string;
  summary: string;
  total_duration: string;
  phases: Phase[];
  skills: { skill: string; level: string; priority: string }[];
  projects: { title: string; description: string; skills: string[] }[];
  certifications: string[];
  daily_routine: string[];
  next_7_days: string[];
  job_readiness_checklist: string[];
  mistakes_to_avoid: string[];
};

const GOALS = [
  "Become a full-stack web developer",
  "Become a Gen AI / LLM engineer",
  "Crack GATE CSE with a top rank",
  "Get a data scientist job",
  "Land an SDE role at a product MNC",
  "Become a cloud & DevOps engineer",
  "Become a cybersecurity analyst",
  "Get into product management",
];
const HOURS = ["5", "10", "15", "20", "30", "40"];

const ok = <T,>(arr: (T | undefined | null)[] | undefined) => (arr ?? []).filter(Boolean) as T[];

function toMarkdown(r: Partial<Roadmap>) {
  const lines = [`# Roadmap: ${r.goal}`, "", r.summary ?? "", "", `**Estimated time:** ${r.total_duration}`, ""];
  ok<Phase>(r.phases).forEach((p, i) => {
    lines.push(`## Phase ${i + 1}: ${p.name} (${p.duration})`, `**Objective:** ${p.objective}`, `**Why:** ${p.why}`, "");
    ok<Step>(p.steps).forEach((s) => lines.push(`### ${s.title} — ${s.duration}`, `- **What:** ${s.what}`, `- **Why:** ${s.why}`, `- **How:** ${s.how}`, ""));
    lines.push(`**Milestone:** ${p.milestone}`, "");
  });
  const list = (title: string, items?: string[]) => items?.length && lines.push(`## ${title}`, ...items.map((x) => `- ${x}`), "");
  lines.push("## Skills", ...ok<Roadmap["skills"][number]>(r.skills).map((s) => `- ${s.skill} — ${s.level} (${s.priority})`), "");
  lines.push("## Projects", ...ok<Roadmap["projects"][number]>(r.projects).map((p) => `- **${p.title}:** ${p.description}`), "");
  list("Certifications", r.certifications);
  list("Next 7 days", r.next_7_days);
  list("Daily routine", r.daily_routine);
  list("Job-readiness checklist", r.job_readiness_checklist);
  list("Mistakes to avoid", r.mistakes_to_avoid);
  return lines.join("\n");
}

function PhaseCard({ phase, index, last }: { phase: Phase; index: number; last: boolean }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="relative pl-12">
      {!last && <span className="absolute top-12 bottom-0 left-[19px] w-0.5 bg-gradient-to-b from-maroon-500/50 to-maroon-500/5" />}
      <span className="absolute top-1 left-0 grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 font-display text-lg font-semibold text-beige-50 shadow-glow">
        {index + 1}
      </span>
      <Panel className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold text-maroon-900">{phase.name}</h3>
            <p className="mt-1 text-[14px] text-ink-700">
              <span className="font-semibold text-ink-900">Objective:</span> {phase.objective}
            </p>
            {phase.why && (
              <p className="mt-1 text-[13.5px] text-ink-600">
                <span className="font-semibold text-ink-800">Why it matters:</span> {phase.why}
              </p>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-300/40 px-3 py-1 text-[12.5px] font-bold text-maroon-900">
            <Clock className="size-3.5" /> {phase.duration}
          </span>
        </div>
        <div className="mt-4 space-y-2">
          {ok<Step>(phase.steps).map((s, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-maroon-900/10 bg-white/75">
              <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
                <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-maroon-50 font-mono text-[11px] font-bold text-maroon-700">
                  {index + 1}.{i + 1}
                </span>
                <span className="min-w-0 flex-1 text-[14px] font-semibold text-ink-900">{s.title}</span>
                {s.duration && <span className="shrink-0 text-[12px] font-semibold text-ink-500">{s.duration}</span>}
                <ChevronDown className={cn("size-4 shrink-0 text-ink-400 transition-transform", open === i && "rotate-180")} />
              </button>
              {open === i && (
                <div className="grid gap-3 border-t border-maroon-900/8 px-4 py-3.5 text-[13.5px] leading-relaxed md:grid-cols-3">
                  {(["what", "why", "how"] as const).map((k) => (
                    <div key={k}>
                      <p className="mb-1 text-[11px] font-bold tracking-[0.14em] text-maroon-600 uppercase">{k === "what" ? "What" : k === "why" ? "Why" : "How"}</p>
                      <p className="text-ink-700">{s[k]}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {phase.milestone && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-[13px] text-emerald-900">
            <Flag className="mt-0.5 size-4 shrink-0" /> <span><span className="font-bold">Milestone:</span> {phase.milestone}</span>
          </p>
        )}
      </Panel>
    </div>
  );
}

function ListCard({ title, icon: Icon, items, numbered }: { title: string; icon: typeof Sun; items?: string[]; numbered?: boolean }) {
  const list = ok<string>(items);
  if (!list.length) return null;
  return (
    <Panel>
      <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
        <Icon className="size-4 text-maroon-600" /> {title}
      </p>
      <ul className="space-y-2">
        {list.map((x, i) => (
          <li key={i} className="flex gap-2.5 text-[13.5px] text-ink-700">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-maroon-50 text-[10.5px] font-bold text-maroon-700">
              {numbered ? i + 1 : "✓"}
            </span>
            {x}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function CareerTool({ openId }: { openId?: string }) {
  const [goal, setGoal] = useState("");
  const [background, setBackground] = useState("");
  const [hours, setHours] = useState("10");
  const [changes, setChanges] = useState("");
  const upload = useDocumentUpload();
  const req = useJsonStream<Roadmap>("/api/ai/career");
  const pending = useRef<null | { goal: string }>(null);
  const busy = req.status === "streaming";
  const r = req.data;

  const history = useResultHistory({
    tool: "career",
    openId,
    onOpen: (conv) => {
      const meta = conv.meta as { goal?: string; background?: string; hours?: string };
      pending.current = null;
      setGoal(meta.goal ?? "");
      setBackground(meta.background ?? "");
      if (meta.hours) setHours(meta.hours);
      req.load(conv.messages.find((m) => m.role === "assistant")?.content ?? "");
    },
    onNew: () => {
      pending.current = null;
      req.reset();
    },
  });
  const { save } = history;

  useEffect(() => {
    if (req.status !== "done" || !pending.current || !req.text) return;
    const p = pending.current;
    pending.current = null;
    save(`Roadmap: ${p.goal}`, [{ role: "user", content: `Goal: ${p.goal}` }, { role: "assistant", content: req.text }], { goal: p.goal, background, hours });
  }, [req.status, req.text, save, background, hours]);

  function generate(g = goal, refine = false) {
    const value = g.trim();
    if (!value) return;
    setGoal(value);
    pending.current = { goal: value };
    req.start({
      goal: value,
      background,
      hours,
      document: upload.doc ? toPayload(upload.doc) : undefined,
      ...(refine ? { previous: req.text, changes } : {}),
    });
    if (refine) setChanges("");
  }

  const phases = ok<Phase>(r?.phases);

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={Compass}
        title="Career Mentor"
        subtitle="Your goal → a step-by-step roadmap with timelines"
        actions={<HistoryButton onClick={history.openDrawer} />}
      />
      {history.drawer}

      <Panel className="no-print mt-7">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generate();
          }}
          className="space-y-3"
        >
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="What's your goal? e.g. I want to become a full-stack web developer"
            className="h-13 w-full rounded-2xl border border-maroon-900/12 bg-white/85 px-5 text-[15px] outline-none focus:border-maroon-500/50 focus:shadow-[0_0_0_4px_rgb(176_42_62/0.08)]"
            maxLength={60000}
            aria-label="Your goal"
          />
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="Your background (e.g. 2nd-year B.Tech CSE, knows basic C)"
              className="h-11 min-w-0 flex-1 rounded-2xl border border-maroon-900/12 bg-white/85 px-4 text-[14px] outline-none focus:border-maroon-500/50"
              maxLength={60000}
              aria-label="Your background"
            />
            <label className="flex h-11 items-center gap-2 rounded-2xl border border-maroon-900/12 bg-white/85 px-4 text-[13.5px] font-semibold text-ink-700">
              <Clock className="size-4 text-maroon-600" />
              <select value={hours} onChange={(e) => setHours(e.target.value)} className="bg-transparent outline-none" aria-label="Hours per week">
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {h} h / week
                  </option>
                ))}
              </select>
            </label>
            {busy ? (
              <Button type="button" variant="secondary" onClick={req.stop}>
                <Square className="size-3.5 fill-current" /> Stop
              </Button>
            ) : (
              <Button type="submit" disabled={!goal.trim() || Boolean(upload.loading)}>
                <Sparkles className="size-4" /> Build my roadmap
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AttachFile upload={upload} label="Attach resume (optional)" disabled={busy} />
            <span className="mx-1 hidden h-5 w-px bg-maroon-900/10 sm:block" />
            {GOALS.map((g) => (
              <button
                key={g}
                type="button"
                disabled={busy}
                onClick={() => generate(g)}
                className="rounded-full border border-maroon-900/10 bg-white/70 px-3 py-1 text-[12.5px] font-semibold text-ink-700 transition hover:border-maroon-500/40 hover:text-maroon-800 disabled:opacity-50"
              >
                {g}
              </button>
            ))}
          </div>
        </form>
      </Panel>

      {req.notice && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
          <CircleAlert className="size-4" /> {req.notice.message}
        </p>
      )}

      {busy && !r?.summary && (
        <Panel className="mt-6 flex flex-col items-center py-14 text-center">
          <Loader2 className="size-10 animate-spin text-maroon-600" />
          <p className="mt-4 font-display text-xl font-semibold text-maroon-900">Your mentor is planning your path…</p>
        </Panel>
      )}

      {r?.summary && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-6">
          <section className="grain relative overflow-hidden rounded-[28px] bg-[radial-gradient(120%_140%_at_0%_0%,#8c1a2e_0%,#4a0b16_55%,#26040a_100%)] p-6 text-beige-50 shadow-lift sm:p-8">
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold-300 uppercase">Your roadmap</p>
            <h2 className="mt-1 font-display text-3xl font-semibold">{r.goal || goal}</h2>
            <p className="mt-3 max-w-3xl text-[14.5px] leading-relaxed text-beige-200/85">{r.summary}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {r.total_duration && (
                <span className="inline-flex items-center gap-2 rounded-2xl bg-white/12 px-4 py-2 text-[13px] font-semibold">
                  <CalendarDays className="size-4 text-gold-300" /> {r.total_duration}
                </span>
              )}
              <span className="inline-flex items-center gap-2 rounded-2xl bg-white/12 px-4 py-2 text-[13px] font-semibold">
                <Flag className="size-4 text-gold-300" /> {phases.length} phases
              </span>
              {!busy && (
                <>
                  <button
                    onClick={() => downloadText(`roadmap-${(r.goal || goal).slice(0, 40).replace(/\W+/g, "-")}.md`, toMarkdown(r), "text/markdown")}
                    className="no-print inline-flex items-center gap-2 rounded-2xl bg-white/12 px-4 py-2 text-[13px] font-semibold hover:bg-white/20"
                  >
                    <Download className="size-4" /> Download
                  </button>
                  <button onClick={() => window.print()} className="no-print inline-flex items-center gap-2 rounded-2xl bg-white/12 px-4 py-2 text-[13px] font-semibold hover:bg-white/20">
                    <Printer className="size-4" /> Print / PDF
                  </button>
                </>
              )}
            </div>
          </section>

          <ListCard title="Your next 7 days" icon={CheckSquare} items={r.next_7_days} numbered />

          <div>
            {phases.map((p, i) => (
              <PhaseCard key={i} phase={p} index={i} last={i === phases.length - 1} />
            ))}
            {busy && (
              <p className="flex items-center gap-2 pl-12 text-[13px] text-ink-500">
                <Loader2 className="size-4 animate-spin" /> adding more of the plan…
              </p>
            )}
          </div>

          {ok<Roadmap["skills"][number]>(r.skills).length > 0 && (
            <Panel>
              <p className="mb-3 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">Skills to build</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ok<Roadmap["skills"][number]>(r.skills).map((s, i) => (
                  <div key={i} className="rounded-2xl bg-white/75 px-4 py-3">
                    <p className="font-semibold text-ink-900">{s.skill}</p>
                    <p className="text-[12.5px] text-ink-500">{s.level}</p>
                    <span
                      className={cn(
                        "mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                        s.priority === "Must have" ? "bg-maroon-700 text-beige-50" : s.priority === "Should have" ? "bg-gold-300/60 text-maroon-900" : "bg-maroon-900/8 text-ink-700",
                      )}
                    >
                      {s.priority}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {ok<Roadmap["projects"][number]>(r.projects).length > 0 && (
              <Panel>
                <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                  <FolderGit2 className="size-4 text-maroon-600" /> Portfolio projects
                </p>
                <ul className="space-y-3">
                  {ok<Roadmap["projects"][number]>(r.projects).map((p, i) => (
                    <li key={i} className="rounded-2xl bg-white/75 p-4">
                      <p className="font-semibold text-ink-900">{p.title}</p>
                      <p className="mt-1 text-[13px] text-ink-700">{p.description}</p>
                      {p.skills?.length > 0 && <p className="mt-1.5 text-[12px] text-ink-500">{p.skills.join(" · ")}</p>}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            <div className="space-y-6">
              <ListCard title="Certifications worth it" icon={Award} items={r.certifications} />
              <ListCard title="Daily routine" icon={Sun} items={r.daily_routine} />
            </div>
            <ListCard title="Job-readiness checklist" icon={CheckSquare} items={r.job_readiness_checklist} />
            <ListCard title="Mistakes to avoid" icon={AlertTriangle} items={r.mistakes_to_avoid} />
          </div>

          {!busy && (
            <Panel className="no-print">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (changes.trim()) generate(goal, true);
                }}
                className="flex flex-col gap-3 md:flex-row"
              >
                <input
                  value={changes}
                  onChange={(e) => setChanges(e.target.value)}
                  placeholder="Refine the plan — e.g. “I only have 3 months”, “focus more on DSA”, “I already know React”"
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-maroon-900/12 bg-white/85 px-4 text-[14px] outline-none focus:border-maroon-500/50"
                  maxLength={60000}
                />
                <Button type="submit" disabled={!changes.trim()}>
                  <Wand2 className="size-4" /> Update roadmap
                </Button>
              </form>
            </Panel>
          )}
        </motion.div>
      )}
    </div>
  );
}
