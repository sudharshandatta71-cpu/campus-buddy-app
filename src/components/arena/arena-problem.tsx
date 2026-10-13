"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Eye,
  FlaskConical,
  History,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import { CodeEditor } from "@/components/code/code-editor";
import { Markdown } from "@/components/chat/markdown";
import { createClient } from "@/lib/supabase/client";
import { LANGUAGE_BY_ID } from "@/lib/exec/languages";
import { ARENA_LANGUAGES, DIFFICULTY_STYLE, VERDICT_LABEL } from "@/lib/arena/meta";
import type { PublicProblem } from "@/lib/arena/problem";
import type { JudgeReport } from "@/app/api/arena/judge/route";
import { cn } from "@/lib/utils";

type LeftTab = "description" | "hints" | "approach" | "submissions";
type Submission = { id: string; language: string; status: string; passed: number; total: number; runtime_ms: number | null; created_at: string; code: string };

const store = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};

const PREP_STEPS = ["Writing the problem statement", "Designing edge cases and hidden tests", "Verifying answers with a reference solution", "Almost ready"];

function Preparing({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, PREP_STEPS.length - 1)), 6000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="w-full max-w-md rounded-[28px] border border-maroon-900/10 bg-beige-50/90 p-7 text-center shadow-soft">
        {error ? (
          <>
            <CircleAlert className="mx-auto size-9 text-maroon-600" />
            <p className="mt-3 font-semibold text-ink-900">{error}</p>
            <button onClick={onRetry} className="mt-4 cursor-pointer rounded-2xl bg-maroon-700 px-4 py-2 text-[13.5px] font-bold text-beige-50">
              Try again
            </button>
          </>
        ) : (
          <>
            <div className="relative mx-auto size-16">
              <motion.span
                className="absolute inset-0 rounded-full border-4 border-maroon-700/15 border-t-maroon-600"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "linear" }}
              />
              <Sparkles className="absolute inset-0 m-auto size-6 text-gold-500" />
            </div>
            <p className="mt-4 font-display text-xl font-semibold text-maroon-900">Preparing this problem</p>
            <p className="mt-1 text-[13px] text-ink-500">First time anyone opens it — this takes about 20 seconds, then it&apos;s instant.</p>
            <ul className="mt-5 space-y-2 text-left text-[13.5px]">
              {PREP_STEPS.map((s, i) => (
                <li key={s} className={cn("flex items-center gap-2.5 transition", i > step && "opacity-40")}>
                  {i < step ? <CheckCircle2 className="size-4 text-emerald-600" /> : i === step ? <Loader2 className="size-4 animate-spin text-maroon-600" /> : <span className="size-4 rounded-full border border-ink-400/50" />}
                  {s}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function Block({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-bold tracking-[0.14em] text-ink-500 uppercase">{label}</p>
      <pre className="max-h-48 overflow-auto rounded-xl bg-ink-950/[0.05] px-3 py-2 font-mono text-[12.5px] whitespace-pre-wrap text-ink-900">{text || " "}</pre>
    </div>
  );
}

export function ArenaProblem({ id }: { id: number }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [problem, setProblem] = useState<PublicProblem | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<LeftTab>("description");
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("");
  const [consoleTab, setConsoleTab] = useState<"tests" | "custom" | "result">("tests");
  const [activeCase, setActiveCase] = useState(0);
  const [customInput, setCustomInput] = useState("");
  const [busy, setBusy] = useState<"run" | "submit" | "custom" | null>(null);
  const [report, setReport] = useState<JudgeReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [hintsShown, setHintsShown] = useState(1);
  const [celebrate, setCelebrate] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    setProblem(null);
    try {
      const res = await fetch(`/api/arena/problem/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't load this problem.");
      setProblem(data);
      setCustomInput(data.examples?.[0]?.input ?? "");
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Couldn't load this problem.");
    }
  }, [id]);

  const loadSubmissions = useCallback(async () => {
    const { data } = await supabase
      .from("arena_submissions")
      .select("id, language, status, passed, total, runtime_ms, created_at, code")
      .eq("problem_id", id)
      .order("created_at", { ascending: false })
      .limit(30);
    setSubmissions((data ?? []) as Submission[]);
  }, [supabase, id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void load();
    void loadSubmissions();
  }, [load, loadSubmissions]);

  // Restore the last language and this problem's draft.
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const lang = store.get("arena:lang");
    const l = lang && ARENA_LANGUAGES.includes(lang) ? lang : "python";
    setLanguage(l);
    setCode(store.get(`arena:${id}:${l}`) ?? LANGUAGE_BY_ID[l].template);
  }, [id]);

  const changeLanguage = (l: string) => {
    store.set("arena:lang", l);
    setLanguage(l);
    setCode(store.get(`arena:${id}:${l}`) ?? LANGUAGE_BY_ID[l].template);
  };

  const onCode = (v: string) => {
    setCode(v);
    store.set(`arena:${id}:${language}`, v);
  };

  const solved = submissions.some((s) => s.status === "accepted");

  const execute = useCallback(
    async (mode: "run" | "submit" | "custom") => {
      if (busy) return;
      setBusy(mode);
      setError(null);
      setConsoleTab("result");
      try {
        const res = await fetch("/api/arena/judge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, language, code, mode, stdin: customInput }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Couldn't run your code.");
        setReport(data);
        const firstFail = (data as JudgeReport).cases.findIndex((c) => c.verdict !== "accepted");
        setActiveCase(Math.max(0, firstFail));
        if (mode === "submit") {
          void loadSubmissions();
          if (data.verdict === "accepted") {
            setCelebrate(true);
            setTimeout(() => setCelebrate(false), 3200);
          }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't run your code.");
      } finally {
        setBusy(null);
      }
    },
    [busy, id, language, code, customInput, loadSubmissions],
  );

  // Ctrl/Cmd+Enter runs, Ctrl/Cmd+Shift+Enter submits.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void execute(e.shiftKey ? "submit" : "run");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [execute]);

  if (!problem) return <Preparing error={loadError} onRetry={load} />;
  const d = DIFFICULTY_STYLE[problem.difficulty];
  const lang = LANGUAGE_BY_ID[language];

  return (
    <div className="flex h-[100dvh] flex-col gap-3 p-3 max-lg:h-auto sm:p-4">
      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/arena" className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-ink-600 hover:bg-maroon-900/6 hover:text-maroon-900">
          <ArrowLeft className="size-4" /> Problem list
        </Link>
        <div className="flex">
          <button onClick={() => id > 1 && router.push(`/arena/${id - 1}`)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-600 hover:bg-maroon-900/6" aria-label="Previous problem">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={() => router.push(`/arena/${id + 1}`)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-600 hover:bg-maroon-900/6" aria-label="Next problem">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => execute("run")}
            disabled={!!busy}
            title="Run on sample tests (Ctrl+Enter)"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-maroon-900/12 bg-white/80 px-3.5 text-[13px] font-bold text-ink-800 transition hover:bg-white disabled:opacity-50"
          >
            {busy === "run" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Run
          </button>
          <button
            onClick={() => execute("submit")}
            disabled={!!busy}
            title="Submit (Ctrl+Shift+Enter)"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 px-4 text-[13px] font-bold text-white shadow-[0_8px_20px_-8px_rgb(5_150_105/0.8)] transition hover:brightness-110 disabled:opacity-50"
          >
            {busy === "submit" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Submit
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Left: problem */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-[22px] border border-maroon-900/10 bg-beige-50/90 shadow-soft max-lg:max-h-[75vh]">
          <div className="flex gap-1 border-b border-maroon-900/8 px-2 pt-2">
            {(
              [
                ["description", "Description", FlaskConical],
                ["hints", "Hints", Lightbulb],
                ["approach", "Approach", Eye],
                ["submissions", "Submissions", History],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={cn(
                  "relative inline-flex cursor-pointer items-center gap-1.5 rounded-t-xl px-3 py-2 text-[13px] font-semibold transition",
                  tab === k ? "text-maroon-800" : "text-ink-500 hover:text-ink-800",
                )}
              >
                <Icon className="size-3.5" /> {label}
                {tab === k && <motion.span layoutId="arena-left-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-maroon-600" />}
              </button>
            ))}
          </div>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-5">
            {tab === "description" && (
              <div>
                <h1 className="font-display text-2xl font-semibold text-maroon-900">
                  {problem.id}. {problem.title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className={cn("rounded-full border px-2.5 py-0.5 font-bold", d.bg)}>{d.label}</span>
                  <span className="rounded-full bg-maroon-900/6 px-2.5 py-0.5 font-semibold text-ink-700">{problem.topic}</span>
                  {problem.tags.map((t) => (
                    <span key={t} className="rounded-full bg-white/80 px-2.5 py-0.5 text-ink-600">
                      {t}
                    </span>
                  ))}
                  {solved && (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                      <CheckCircle2 className="size-3.5" /> Solved
                    </span>
                  )}
                </div>
                <Markdown content={problem.statement} className="mt-4 text-[14.5px]" />
                <h3 className="mt-5 text-[13px] font-bold text-ink-900">Input</h3>
                <Markdown content={problem.input_format} className="text-[14px]" />
                <h3 className="mt-3 text-[13px] font-bold text-ink-900">Output</h3>
                <Markdown content={problem.output_format} className="text-[14px]" />
                {problem.examples.map((e, i) => (
                  <div key={i} className="mt-4 rounded-2xl border border-maroon-900/8 bg-white/70 p-4">
                    <p className="mb-2 text-[13px] font-bold text-ink-900">Example {i + 1}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Block label="Input" text={e.input} />
                      <Block label="Output" text={e.output} />
                    </div>
                    {e.explanation && <Markdown content={`**Explanation:** ${e.explanation}`} className="mt-2 text-[13.5px]" />}
                  </div>
                ))}
                {problem.constraints.length > 0 && (
                  <>
                    <h3 className="mt-5 text-[13px] font-bold text-ink-900">Constraints</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13.5px] text-ink-700">
                      {problem.constraints.map((c, i) => (
                        <li key={i}>
                          <Markdown content={c} className="inline [&_p]:inline" />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <p className="mt-5 text-[12px] text-ink-400">Judged on {problem.test_count} tests · read from standard input, print to standard output.</p>
              </div>
            )}

            {tab === "hints" && (
              <div className="space-y-3">
                {problem.hints.slice(0, hintsShown).map((h, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-gold-400/40 bg-gold-300/15 p-4">
                    <p className="mb-1 text-[12px] font-bold tracking-wide text-gold-500 uppercase">Hint {i + 1}</p>
                    <Markdown content={h} className="text-[14px]" />
                  </motion.div>
                ))}
                {hintsShown < problem.hints.length && (
                  <button onClick={() => setHintsShown((n) => n + 1)} className="cursor-pointer rounded-xl border border-maroon-900/12 bg-white/80 px-3.5 py-2 text-[13px] font-semibold text-maroon-800">
                    Show next hint
                  </button>
                )}
              </div>
            )}

            {tab === "approach" &&
              (solved || revealed ? (
                <div>
                  <h3 className="font-display text-lg font-semibold text-maroon-900">Optimal approach</h3>
                  <Markdown content={problem.approach} className="mt-2 text-[14.5px]" />
                  <p className="mt-3 rounded-xl bg-maroon-900/5 px-3 py-2 text-[13px] font-semibold text-ink-800">⏱ {problem.complexity}</p>
                </div>
              ) : (
                <div className="grid place-items-center py-14 text-center">
                  <Eye className="size-8 text-ink-400" />
                  <p className="mt-3 max-w-xs text-[14px] text-ink-600">The approach unlocks when you solve the problem. Want a peek anyway?</p>
                  <button onClick={() => setRevealed(true)} className="mt-4 cursor-pointer rounded-xl bg-maroon-700 px-4 py-2 text-[13px] font-bold text-beige-50">
                    Reveal approach
                  </button>
                </div>
              ))}

            {tab === "submissions" &&
              (submissions.length === 0 ? (
                <p className="py-14 text-center text-[14px] text-ink-500">No submissions yet — press Submit when you&apos;re ready.</p>
              ) : (
                <ul className="divide-y divide-maroon-900/8">
                  {submissions.map((s) => (
                    <li key={s.id}>
                      <button
                        onClick={() => {
                          if (!ARENA_LANGUAGES.includes(s.language)) return;
                          setLanguage(s.language);
                          onCode(s.code);
                        }}
                        className="flex w-full cursor-pointer items-center gap-3 py-3 text-left hover:bg-maroon-900/[0.03]"
                        title="Load this code into the editor"
                      >
                        {s.status === "accepted" ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" /> : <XCircle className="size-4 shrink-0 text-maroon-600" />}
                        <span className={cn("w-40 shrink-0 text-[13px] font-bold", s.status === "accepted" ? "text-emerald-700" : "text-maroon-700")}>{VERDICT_LABEL[s.status]}</span>
                        <span className="text-[12.5px] text-ink-600">{LANGUAGE_BY_ID[s.language]?.label ?? s.language}</span>
                        <span className="ml-auto text-[12px] text-ink-500">
                          {s.passed}/{s.total} · {s.runtime_ms ?? 0} ms · {new Date(s.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
          </div>
        </section>

        {/* Right: editor + console */}
        <section className="flex min-h-0 flex-col gap-3">
          <div className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-[22px] border border-maroon-900/15 bg-ink-950 shadow-soft">
            <div className="flex items-center gap-2 border-b border-white/8 px-3 py-2">
              <select
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="h-8 cursor-pointer rounded-lg border border-white/10 bg-white/[0.06] px-2 text-[12.5px] font-semibold text-beige-100 outline-none"
                aria-label="Language"
              >
                {ARENA_LANGUAGES.map((l) => (
                  <option key={l} value={l} className="bg-ink-900">
                    {LANGUAGE_BY_ID[l].label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => onCode(lang.template)}
                className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] text-beige-300/70 hover:bg-white/8 hover:text-beige-50"
                title="Reset to the starter template"
              >
                <RotateCcw className="size-3.5" /> Reset
              </button>
            </div>
            <CodeEditor value={code} onChange={onCode} language={lang.monaco} path={`arena-${id}.${lang.ext}`} className="min-h-0 flex-1" />
          </div>

          <div className="flex h-[260px] shrink-0 flex-col overflow-hidden rounded-[22px] border border-maroon-900/10 bg-beige-50/90 shadow-soft">
            <div className="flex items-center gap-1 border-b border-maroon-900/8 px-2 pt-1.5">
              {(
                [
                  ["tests", "Testcases", FlaskConical],
                  ["custom", "Custom input", Terminal],
                  ["result", "Result", CheckCircle2],
                ] as const
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  onClick={() => setConsoleTab(k)}
                  className={cn("relative inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[12.5px] font-semibold", consoleTab === k ? "text-maroon-800" : "text-ink-500 hover:text-ink-800")}
                >
                  <Icon className="size-3.5" /> {label}
                  {consoleTab === k && <motion.span layoutId="arena-console-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-maroon-600" />}
                </button>
              ))}
              {consoleTab === "custom" && (
                <button
                  onClick={() => execute("custom")}
                  disabled={!!busy}
                  className="mr-1 ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-maroon-700 px-3 py-1 text-[12px] font-bold text-beige-50 disabled:opacity-50"
                >
                  {busy === "custom" ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Run with this input
                </button>
              )}
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3.5">
              {consoleTab === "tests" && (
                <>
                  <div className="mb-2.5 flex gap-1.5">
                    {problem.examples.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveCase(i)}
                        className={cn("cursor-pointer rounded-lg px-3 py-1 text-[12.5px] font-semibold", activeCase === i ? "bg-maroon-700 text-beige-50" : "bg-maroon-900/6 text-ink-700")}
                      >
                        Case {i + 1}
                      </button>
                    ))}
                  </div>
                  {problem.examples[activeCase] && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Block label="Input" text={problem.examples[activeCase].input} />
                      <Block label="Expected output" text={problem.examples[activeCase].output} />
                    </div>
                  )}
                </>
              )}

              {consoleTab === "custom" && (
                <div className="grid h-full gap-2 sm:grid-cols-2">
                  <textarea
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    spellCheck={false}
                    className="min-h-28 resize-none rounded-xl border border-maroon-900/10 bg-white/80 p-2.5 font-mono text-[12.5px] outline-none focus:border-maroon-500/40"
                    placeholder="Type your own input…"
                  />
                  <div className="min-h-28">
                    {report?.mode === "custom" && report.custom ? (
                      <>
                        <Block label={`Output · ${report.custom.ms} ms`} text={report.custom.output} />
                        {report.custom.stderr && <pre className="mt-2 rounded-xl bg-maroon-50 p-2 font-mono text-[12px] whitespace-pre-wrap text-maroon-800">{report.custom.stderr}</pre>}
                      </>
                    ) : report?.mode === "custom" && report.compile_output ? (
                      <pre className="rounded-xl bg-maroon-50 p-2 font-mono text-[12px] whitespace-pre-wrap text-maroon-800">{report.compile_output}</pre>
                    ) : (
                      <p className="pt-6 text-center text-[12.5px] text-ink-500">Your program&apos;s output appears here.</p>
                    )}
                  </div>
                </div>
              )}

              {consoleTab === "result" &&
                (busy ? (
                  <div className="flex h-full items-center justify-center gap-2 text-[13.5px] text-ink-600">
                    <Loader2 className="size-4 animate-spin text-maroon-600" /> {busy === "submit" ? "Judging on all tests…" : "Running…"}
                  </div>
                ) : error ? (
                  <p className="flex items-center gap-2 text-[13.5px] text-maroon-700">
                    <CircleAlert className="size-4" /> {error}
                  </p>
                ) : !report || report.mode === "custom" ? (
                  <p className="pt-10 text-center text-[13px] text-ink-500">Run or submit your code to see results here.</p>
                ) : (
                  <div>
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className={cn("font-display text-xl font-semibold", report.verdict === "accepted" ? "text-emerald-700" : "text-maroon-700")}>
                        {report.mode === "run" && report.verdict === "accepted" ? "All samples passed" : VERDICT_LABEL[report.verdict]}
                      </span>
                      {report.verdict !== "compile_error" && (
                        <span className="inline-flex items-center gap-1 text-[12.5px] text-ink-600">
                          {report.passed}/{report.total} tests passed · <Clock className="size-3" /> {report.runtime_ms} ms
                        </span>
                      )}
                    </div>
                    {report.compile_output && (
                      <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-maroon-50 p-2.5 font-mono text-[12px] whitespace-pre-wrap text-maroon-800">{report.compile_output}</pre>
                    )}
                    {report.cases.length > 0 && (
                      <>
                        <div className="mt-2.5 mb-2 flex flex-wrap gap-1.5">
                          {report.cases.map((c, i) => (
                            <button
                              key={i}
                              onClick={() => setActiveCase(i)}
                              className={cn(
                                "inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold",
                                activeCase === i ? "bg-ink-900 text-beige-50" : "bg-maroon-900/6 text-ink-700",
                              )}
                            >
                              {c.verdict === "accepted" ? <CheckCircle2 className="size-3 text-emerald-500" /> : <XCircle className="size-3 text-maroon-500" />}
                              {c.sample ? `Case ${c.index + 1}` : "Hidden test"}
                            </button>
                          ))}
                        </div>
                        {report.cases[activeCase] && (
                          <div className="grid gap-2 sm:grid-cols-3">
                            <Block label="Input" text={report.cases[activeCase].input} />
                            <Block label="Your output" text={report.cases[activeCase].output} />
                            <Block label="Expected" text={report.cases[activeCase].expected} />
                            {report.cases[activeCase].stderr && (
                              <pre className="rounded-xl bg-maroon-50 p-2 font-mono text-[12px] whitespace-pre-wrap text-maroon-800 sm:col-span-3">{report.cases[activeCase].stderr}</pre>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </section>
      </div>

      <AnimatePresence>
        {celebrate && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="pointer-events-none fixed inset-x-0 top-24 z-50 mx-auto w-fit rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-700 px-7 py-4 text-center text-white shadow-2xl"
          >
            <p className="font-display text-2xl font-semibold">Accepted! 🎉</p>
            <p className="text-[13px] text-emerald-50/90">Solved count updated — on to the next one.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
