"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { CalendarClock, CalendarPlus, CircleAlert, Download, Lightbulb, Loader2, Printer, Sheet, Sparkles, Square } from "lucide-react";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { AttachFile } from "@/components/docs/attach-file";
import { useJsonStream } from "@/components/docs/use-json-stream";
import { Button } from "@/components/ui/button";
import { ChoiceGrid, Panel, StepLabel, ToolHeader } from "@/components/tools/tool-page";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";
import { toPayload } from "@/lib/documents/payload";
import { cn, downloadText } from "@/lib/utils";

type Item = { time: string; task: string; details: string; category: string };
type Period = { label: string; date: string; focus: string; items: Item[] };
type Schedule = { title: string; summary: string; tips: string[]; periods: Period[] };
type PlanType = "daily" | "weekly" | "monthly" | "yearly";

const TYPES: { value: PlanType; label: string; hint: string }[] = [
  { value: "daily", label: "Daily", hint: "Hour-by-hour days" },
  { value: "weekly", label: "Weekly", hint: "Day-by-day weeks" },
  { value: "monthly", label: "Monthly", hint: "Week-by-week" },
  { value: "yearly", label: "Yearly", hint: "Month-by-month" },
];
const LENGTHS: Record<PlanType, { options: number[]; unit: string; max: number }> = {
  daily: { options: [1, 3, 7, 14, 30], unit: "day", max: 31 },
  weekly: { options: [1, 2, 4, 8, 12], unit: "week", max: 26 },
  monthly: { options: [1, 3, 6, 12], unit: "month", max: 24 },
  yearly: { options: [1, 2, 3], unit: "year", max: 3 },
};
const IDEAS = [
  "GATE CSE preparation alongside college",
  "End-semester exams: DBMS, OS, CN, Maths",
  "Learn full-stack web development",
  "Placement prep: DSA + aptitude + core CS",
  "Daily routine with gym, college and coding practice",
];

const CATEGORY_STYLE: Record<string, string> = {
  study: "bg-maroon-700 text-beige-50",
  revision: "bg-gold-400 text-maroon-950",
  practice: "bg-maroon-500 text-white",
  project: "bg-ink-800 text-beige-50",
  break: "bg-emerald-100 text-emerald-900",
  health: "bg-emerald-600 text-white",
  personal: "bg-beige-300 text-ink-900",
  test: "bg-maroon-950 text-gold-300",
};

const today = () => new Date().toISOString().slice(0, 10);
const ok = <T,>(arr?: (T | null | undefined)[]) => (arr ?? []).filter(Boolean) as T[];

// ── Exports ──────────────────────────────────────────────────────
const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
function parseRange(time: string) {
  const m = time.match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*[–—-]\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?/i);
  if (!m) return null;
  const to24 = (h: number, ap?: string) => (ap ? (ap.toLowerCase() === "pm" && h < 12 ? h + 12 : ap.toLowerCase() === "am" && h === 12 ? 0 : h) : h);
  return { sh: to24(+m[1], m[3] ?? m[6]), sm: +m[2], eh: to24(+m[4], m[6] ?? m[3]), em: +m[5] };
}

function toIcs(s: Partial<Schedule>, type: PlanType, start: string) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Campus Buddy//Schedule//EN", "CALSCALE:GREGORIAN"];
  const base = new Date(`${start}T00:00:00`);
  const now = stamp(new Date());
  ok<Period>(s.periods).forEach((p, pi) => {
    const pDate = p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? new Date(`${p.date}T00:00:00`) : new Date(base.getTime() + pi * (type === "daily" ? 1 : 7) * 86_400_000);
    ok<Item>(p.items).forEach((it, ii) => {
      const uid = `${pi}-${ii}-${Date.now()}@campusbuddy`;
      const range = type === "daily" ? parseRange(it.time) : null;
      lines.push("BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${now}`);
      if (range) {
        const a = new Date(pDate);
        a.setHours(range.sh, range.sm);
        const b = new Date(pDate);
        b.setHours(range.eh, range.em);
        if (b <= a) b.setDate(b.getDate() + 1);
        lines.push(`DTSTART:${stamp(a)}`, `DTEND:${stamp(b)}`);
      } else {
        const d = new Date(pDate.getTime() + (type === "weekly" ? ii : type === "monthly" ? ii * 7 : 0) * 86_400_000);
        const day = d.toISOString().slice(0, 10).replace(/-/g, "");
        lines.push(`DTSTART;VALUE=DATE:${day}`);
      }
      lines.push(`SUMMARY:${icsEscape(it.task)}`, `DESCRIPTION:${icsEscape(`${p.label} — ${p.focus}\n${it.details}`)}`, "END:VEVENT");
    });
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function toCsv(s: Partial<Schedule>) {
  const q = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Period", "Date", "Focus", "Time", "Task", "Details", "Category"].map(q).join(",")];
  ok<Period>(s.periods).forEach((p) => ok<Item>(p.items).forEach((it) => rows.push([p.label, p.date, p.focus, it.time, it.task, it.details, it.category].map(q).join(","))));
  return rows.join("\n");
}

function toMarkdown(s: Partial<Schedule>) {
  const out = [`# ${s.title}`, "", s.summary ?? "", ""];
  ok<Period>(s.periods).forEach((p) => {
    out.push(`## ${p.label}${p.focus ? ` — ${p.focus}` : ""}`, "", "| Time | Task | Details |", "|---|---|---|");
    ok<Item>(p.items).forEach((it) => out.push(`| ${it.time} | ${it.task} | ${it.details.replace(/\|/g, "/")} |`));
    out.push("");
  });
  if (s.tips?.length) out.push("## Tips", ...s.tips.map((t) => `- ${t}`));
  return out.join("\n");
}

export function ScheduleTool({ openId }: { openId?: string }) {
  const [about, setAbout] = useState("");
  const [type, setType] = useState<PlanType>("weekly");
  const [length, setLength] = useState(4);
  const [start, setStart] = useState(today);
  const [hours, setHours] = useState("6");
  const [wake, setWake] = useState("06:30");
  const [sleep, setSleep] = useState("23:00");
  const [notes, setNotes] = useState("");
  const upload = useDocumentUpload();
  const req = useJsonStream<Schedule>("/api/ai/schedule");
  const pending = useRef<{ about: string } | null>(null);
  const busy = req.status === "streaming";
  const s = req.data;
  const periods = ok<Period>(s?.periods);
  const cfg = LENGTHS[type];

  const history = useResultHistory({
    tool: "schedule",
    openId,
    onOpen: (conv) => {
      const meta = conv.meta as { about?: string; type?: PlanType; length?: number; start?: string };
      pending.current = null;
      setAbout(meta.about ?? "");
      if (meta.type) setType(meta.type);
      if (meta.length) setLength(meta.length);
      if (meta.start) setStart(meta.start);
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
    save(
      `${s?.title || p.about} (${type})`,
      [{ role: "user", content: `${type} schedule · ${length} ${cfg.unit}(s) · ${p.about}` }, { role: "assistant", content: req.text }],
      { about: p.about, type, length, start },
    );
  }, [req.status, req.text, save, s?.title, type, length, start, cfg.unit]);

  function generate() {
    if (!about.trim()) return;
    pending.current = { about: about.trim() };
    req.start({ about, type, length, start, hours, wake, sleep, notes, document: upload.doc ? toPayload(upload.doc) : undefined });
  }

  const fileBase = (s?.title || "schedule").slice(0, 40).replace(/\W+/g, "-").toLowerCase();

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={CalendarClock}
        title="Schedule Generator"
        subtitle="Daily, weekly, monthly or yearly plans — calendar-ready"
        actions={<HistoryButton onClick={history.openDrawer} />}
      />
      {history.drawer}

      <div className="mt-7 grid items-start gap-6 xl:grid-cols-[420px_1fr]">
        <div className="no-print space-y-5 xl:sticky xl:top-6">
          <Panel>
            <StepLabel n={1}>What is the schedule for?</StepLabel>
            <textarea
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              rows={3}
              maxLength={60000}
              placeholder="e.g. Prepare for GATE CSE while attending college, weak in TOC and Maths"
              className="w-full resize-none rounded-2xl border border-maroon-900/12 bg-white/85 px-4 py-3 text-[14px] outline-none focus:border-maroon-500/50"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {IDEAS.map((i) => (
                <button key={i} type="button" onClick={() => setAbout(i)} className="rounded-full border border-maroon-900/10 bg-white/70 px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-600 hover:text-maroon-800">
                  {i}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <AttachFile upload={upload} label="Attach syllabus / timetable" disabled={busy} />
            </div>
          </Panel>
          <Panel>
            <StepLabel n={2}>Plan type & length</StepLabel>
            <ChoiceGrid
              layoutId="sched-type"
              columns={2}
              value={type}
              disabled={busy}
              onChange={(t) => {
                setType(t);
                setLength(LENGTHS[t].options[Math.min(2, LENGTHS[t].options.length - 1)]);
              }}
              options={TYPES}
            />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {cfg.options.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={busy}
                  onClick={() => setLength(n)}
                  className={cn(
                    "h-9 rounded-xl border px-3 text-[13px] font-bold transition",
                    length === n ? "border-maroon-700 bg-maroon-700 text-beige-50" : "border-maroon-900/12 bg-white/80 text-ink-700 hover:border-maroon-500/40",
                  )}
                >
                  {n} {cfg.unit}
                  {n > 1 ? "s" : ""}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={cfg.max}
                value={length}
                onChange={(e) => setLength(Math.max(1, Math.min(cfg.max, Number(e.target.value) || 1)))}
                className="h-9 w-20 rounded-xl border border-maroon-900/12 bg-white/80 px-2 text-[13px] font-bold outline-none"
                aria-label={`Number of ${cfg.unit}s`}
              />
            </div>
          </Panel>
          <Panel>
            <StepLabel n={3}>Your time</StepLabel>
            <div className="grid grid-cols-2 gap-3 text-[12.5px] font-semibold text-ink-600">
              <label className="space-y-1">
                Start date
                <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-10 w-full rounded-xl border border-maroon-900/12 bg-white/85 px-3 text-[13.5px] text-ink-900 outline-none" />
              </label>
              <label className="space-y-1">
                Study hours / day
                <input type="number" min={1} max={16} value={hours} onChange={(e) => setHours(e.target.value)} className="h-10 w-full rounded-xl border border-maroon-900/12 bg-white/85 px-3 text-[13.5px] text-ink-900 outline-none" />
              </label>
              <label className="space-y-1">
                Wake up
                <input type="time" value={wake} onChange={(e) => setWake(e.target.value)} className="h-10 w-full rounded-xl border border-maroon-900/12 bg-white/85 px-3 text-[13.5px] text-ink-900 outline-none" />
              </label>
              <label className="space-y-1">
                Sleep
                <input type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} className="h-10 w-full rounded-xl border border-maroon-900/12 bg-white/85 px-3 text-[13.5px] text-ink-900 outline-none" />
              </label>
            </div>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={60000}
              placeholder="Anything else? (college 9–4 on weekdays, gym at 6 pm…)"
              className="mt-3 h-10 w-full rounded-xl border border-maroon-900/12 bg-white/85 px-3 text-[13.5px] outline-none"
            />
          </Panel>
          {busy ? (
            <Button size="lg" variant="secondary" className="w-full" onClick={req.stop}>
              <Square className="size-3.5 fill-current" /> Stop
            </Button>
          ) : (
            <Button size="lg" className="w-full" onClick={generate} disabled={!about.trim() || Boolean(upload.loading)}>
              <Sparkles className="size-[18px]" /> Generate {type} schedule
            </Button>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          {req.notice && (
            <p className="flex items-center gap-2 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
              <CircleAlert className="size-4" /> {req.notice.message}
            </p>
          )}
          {!s && !busy && (
            <Panel className="flex min-h-[420px] flex-col items-center justify-center text-center">
              <CalendarClock className="size-14 text-maroon-300" />
              <p className="mt-5 font-display text-2xl font-semibold text-maroon-900">Your schedule appears here</p>
              <p className="mt-2 max-w-md text-[14px] text-ink-500">Describe your goal, pick daily / weekly / monthly / yearly and the length, then export it to Google Calendar, Outlook or Excel.</p>
            </Panel>
          )}
          {busy && !periods.length && (
            <Panel className="flex flex-col items-center py-16 text-center">
              <Loader2 className="size-10 animate-spin text-maroon-600" />
              <p className="mt-4 font-display text-xl font-semibold text-maroon-900">Planning every {cfg.unit}…</p>
            </Panel>
          )}
          {s?.title && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Panel>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
                      {type} plan · {periods.length} {type === "yearly" ? "months" : `${cfg.unit}s`}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-maroon-900">{s.title}</h2>
                    {s.summary && <p className="mt-1.5 max-w-3xl text-[14px] text-ink-700">{s.summary}</p>}
                  </div>
                  {!busy && (
                    <div className="no-print flex flex-wrap gap-1">
                      <Button size="sm" variant="secondary" shimmer={false} onClick={() => downloadText(`${fileBase}.ics`, toIcs(s, type, start), "text/calendar")}>
                        <CalendarPlus className="size-4" /> Calendar (.ics)
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => downloadText(`${fileBase}.csv`, toCsv(s), "text/csv")}>
                        <Sheet className="size-4" /> CSV
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => downloadText(`${fileBase}.md`, toMarkdown(s), "text/markdown")}>
                        <Download className="size-4" /> .md
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => window.print()}>
                        <Printer className="size-4" /> Print
                      </Button>
                    </div>
                  )}
                </div>
              </Panel>
            </motion.div>
          )}
          {periods.map((p, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Panel className="break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-maroon-900">{p.label}</h3>
                  {p.focus && <p className="text-[12.5px] font-semibold text-maroon-600">{p.focus}</p>}
                </div>
                <div className="mt-3 divide-y divide-maroon-900/8 overflow-hidden rounded-2xl border border-maroon-900/10 bg-white/80">
                  {ok<Item>(p.items).map((it, j) => (
                    <div key={j} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[130px_1fr_auto] sm:items-center sm:gap-4">
                      <span className="font-mono text-[12.5px] font-semibold text-ink-600">{it.time}</span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink-900">{it.task}</span>
                        {it.details && <span className="block text-[12.5px] text-ink-500">{it.details}</span>}
                      </span>
                      {it.category && (
                        <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-[10.5px] font-bold capitalize", CATEGORY_STYLE[it.category] ?? "bg-maroon-50 text-maroon-800")}>
                          {it.category}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </Panel>
            </motion.div>
          ))}
          {busy && periods.length > 0 && (
            <p className="flex items-center gap-2 text-[13px] text-ink-500">
              <Loader2 className="size-4 animate-spin" /> planning the rest…
            </p>
          )}
          {ok<string>(s?.tips).length > 0 && !busy && (
            <Panel>
              <p className="mb-2 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                <Lightbulb className="size-4 text-gold-500" /> Tips to stick to it
              </p>
              <ul className="space-y-1.5 text-[13.5px] text-ink-700">
                {ok<string>(s?.tips).map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
