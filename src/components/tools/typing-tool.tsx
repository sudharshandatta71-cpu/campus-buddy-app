"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Award, CircleAlert, Gauge, Keyboard, Loader2, RotateCcw, Sparkles, Target, Timer, Trophy, Zap } from "lucide-react";
import { ChoiceGrid, Panel, StepLabel, ToolHeader } from "@/components/tools/tool-page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Level = "easy" | "medium" | "hard";
type Passage = { title: string; text: string; words: number; topic: string };
type Result = {
  wpm: number;
  raw: number;
  accuracy: number;
  correct: number;
  incorrect: number;
  seconds: number;
  completed: boolean;
  samples: number[];
  level: Level;
  minutes: number;
  at: number;
};

const LEVELS: { value: Level; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "Simple words · ~30 WPM" },
  { value: "medium", label: "Medium", hint: "Punctuation · ~45 WPM" },
  { value: "hard", label: "Hard", hint: "Complex text · ~65 WPM" },
];
const DURATIONS = [1, 2, 3, 5, 10];
const TARGET_WPM: Record<Level, number> = { easy: 30, medium: 45, hard: 65 };

const store = {
  get<T>(k: string, f: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : f;
    } catch {
      return f;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  },
};

function Stat({ icon: Icon, label, value, accent }: { icon: typeof Gauge; label: string; value: string; accent?: boolean }) {
  return (
    <div className={cn("rounded-2xl border px-4 py-3", accent ? "border-transparent bg-gradient-to-br from-maroon-600 to-maroon-900 text-beige-50 shadow-glow" : "border-maroon-900/10 bg-white/75")}>
      <p className={cn("flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase", accent ? "text-beige-200/80" : "text-ink-500")}>
        <Icon className="size-3.5" /> {label}
      </p>
      <p className={cn("mt-0.5 font-display text-3xl font-semibold", accent ? "text-beige-50" : "text-maroon-900")}>{value}</p>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(10, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${40 - (v / max) * 36}`).join(" ");
  return (
    <svg viewBox="0 0 100 42" className="h-24 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="tt-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#b02a3e" stopOpacity="0.35" />
          <stop offset="1" stopColor="#b02a3e" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,42 ${pts} 100,42`} fill="url(#tt-fill)" />
      <polyline points={pts} fill="none" stroke="#931c30" strokeWidth="1.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function TypingTool() {
  const [level, setLevel] = useState<Level>("easy");
  const [minutes, setMinutes] = useState(1);
  const [topic, setTopic] = useState("");
  const [passage, setPassage] = useState<Passage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [keys, setKeys] = useState(0);
  const [history, setHistory] = useState<Result[]>([]);
  const [focused, setFocused] = useState(false);
  const samples = useRef<number[]>([]);
  const liveWpmRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore from localStorage after mount
    setHistory(store.get<Result[]>("typing:history", []));
  }, []);

  const total = minutes * 60;
  const elapsed = startedAt ? Math.min(total, (now - startedAt) / 1000) : 0;
  const left = Math.max(0, Math.ceil(total - elapsed));

  const correctChars = useMemo(() => {
    if (!passage) return 0;
    let c = 0;
    for (let i = 0; i < typed.length; i++) if (typed[i] === passage.text[i]) c++;
    return c;
  }, [typed, passage]);

  const liveWpm = elapsed > 1 ? Math.round(correctChars / 5 / (elapsed / 60)) : 0;
  const liveAcc = keys ? Math.max(0, Math.round(((keys - mistakes) / keys) * 100)) : 100;

  const generate = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/ai/typing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ difficulty: level, minutes, topic }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create a passage.");
      setPassage(data);
      reset();
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create a passage.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setTyped("");
    setStartedAt(null);
    setNow(0);
    setResult(null);
    setMistakes(0);
    setKeys(0);
    samples.current = [];
  };

  const finish = useCallback(
    (completed: boolean) => {
      if (!passage || !startedAt || result) return;
      const secs = Math.max(1, Math.min(total, (Date.now() - startedAt) / 1000));
      const r: Result = {
        wpm: Math.round(correctChars / 5 / (secs / 60)),
        raw: Math.round(typed.length / 5 / (secs / 60)),
        // Every wrong keystroke counts against accuracy, even if it was corrected later.
        accuracy: keys ? Math.max(0, Math.round(((keys - mistakes) / keys) * 100)) : 100,
        correct: correctChars,
        incorrect: typed.length - correctChars,
        seconds: Math.round(secs),
        completed,
        samples: [...samples.current],
        level,
        minutes,
        at: Date.now(),
      };
      setResult(r);
      setHistory((h) => {
        const next = [r, ...h].slice(0, 30);
        store.set("typing:history", next);
        return next;
      });
    },
    [passage, startedAt, result, total, correctChars, typed.length, mistakes, keys, level, minutes],
  );

  // Clock + WPM samples every second.
  useEffect(() => {
    if (!startedAt || result) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      const secs = (n - startedAt) / 1000;
      if (secs >= total) finish(false);
    }, 200);
    return () => clearInterval(t);
  }, [startedAt, result, total, finish]);

  useEffect(() => {
    if (!startedAt || result) return;
    const t = setInterval(() => samples.current.push(liveWpmRef.current), 1000);
    return () => clearInterval(t);
  }, [startedAt, result]);
  useEffect(() => {
    liveWpmRef.current = liveWpm;
  }, [liveWpm]);

  // Keep the caret line in view.
  useEffect(() => {
    caretRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [typed.length]);

  const onType = (value: string) => {
    if (!passage || result) return;
    if (value.length > passage.text.length) value = value.slice(0, passage.text.length);
    if (!startedAt && value.length) {
      const n = Date.now();
      setStartedAt(n);
      setNow(n);
    }
    if (value.length > typed.length) {
      setKeys((k) => k + (value.length - typed.length));
      if (value[value.length - 1] !== passage.text[value.length - 1]) setMistakes((m) => m + 1);
    }
    setTyped(value);
    if (value.length === passage.text.length) setTimeout(() => finish(true), 0);
  };

  const best = useMemo(() => history.filter((h) => h.level === level && h.minutes === minutes).reduce((b, h) => Math.max(b, h.wpm), 0), [history, level, minutes]);

  const chars = useMemo(() => passage?.text.split("") ?? [], [passage]);

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader icon={Keyboard} title="Typing Speed Test" subtitle="Pick a level and a time — get a fresh passage sized to fit, then race the clock" />

      {/* Setup */}
      <Panel className="mt-6">
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr_1fr]">
          <div>
            <StepLabel n={1}>Difficulty</StepLabel>
            <ChoiceGrid options={LEVELS} value={level} onChange={setLevel} layoutId="tt-level" />
          </div>
          <div>
            <StepLabel n={2}>Time</StepLabel>
            <ChoiceGrid options={DURATIONS.map((d) => ({ value: d, label: `${d} min` }))} value={minutes} onChange={setMinutes} columns={5} layoutId="tt-min" />
          </div>
          <div>
            <StepLabel n={3}>Topic (optional)</StepLabel>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. space, cricket, AI"
              className="h-11 w-full rounded-2xl border border-maroon-900/12 bg-white/80 px-3.5 text-[14px] outline-none focus:border-maroon-500/40 focus:ring-4 focus:ring-maroon-500/10"
            />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={generate} loading={loading}>
            <Sparkles className="size-4" /> {passage ? "New passage" : "Generate passage"}
          </Button>
          {passage && (
            <Button variant="secondary" onClick={() => { reset(); setTimeout(() => inputRef.current?.focus(), 30); }}>
              <RotateCcw className="size-4" /> Restart
            </Button>
          )}
          <span className="text-[13px] text-ink-500">
            ≈ {Math.round(TARGET_WPM[level] * minutes * 1.1)} words · personal best here: <b className="text-maroon-800">{best || "—"} WPM</b>
          </span>
        </div>
        {error && (
          <p className="mt-3 flex items-center gap-2 text-[13.5px] text-maroon-700">
            <CircleAlert className="size-4" /> {error}
          </p>
        )}
      </Panel>

      {passage && (
        <>
          {/* Live stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat icon={Timer} label="Time left" value={`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`} accent />
            <Stat icon={Gauge} label="WPM" value={String(result?.wpm ?? liveWpm)} />
            <Stat icon={Target} label="Accuracy" value={`${result?.accuracy ?? liveAcc}%`} />
            <Stat icon={Zap} label="Progress" value={`${Math.round((typed.length / passage.text.length) * 100)}%`} />
          </div>

          {/* Passage */}
          <div className="relative mt-4" onClick={() => inputRef.current?.focus()}>
            <Panel className="cursor-text">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-lg font-semibold text-maroon-900">{passage.title}</p>
                <span className="text-[12px] text-ink-500">{passage.words} words</span>
              </div>
              <div className="scroll-thin max-h-[300px] overflow-y-auto pr-2 font-mono text-[19px] leading-[1.9] tracking-wide select-none">
                {chars.map((ch, i) => {
                  const t = typed[i];
                  const state = i < typed.length ? (t === ch ? "ok" : "bad") : i === typed.length ? "caret" : "todo";
                  return (
                    <span
                      key={i}
                      ref={state === "caret" ? caretRef : undefined}
                      className={cn(
                        "relative",
                        state === "ok" && "text-emerald-700",
                        state === "bad" && (ch === " " ? "bg-maroon-200" : "bg-maroon-100 text-maroon-600 underline decoration-maroon-500"),
                        state === "todo" && "text-ink-400",
                        state === "caret" && "text-ink-900",
                      )}
                    >
                      {state === "caret" && focused && !result && (
                        <motion.span className="absolute top-[0.25em] -left-px h-[1.25em] w-0.5 rounded bg-maroon-600" animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 1 }} />
                      )}
                      {ch}
                    </span>
                  );
                })}
              </div>
            </Panel>
            <textarea
              ref={inputRef}
              value={typed}
              onChange={(e) => onType(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              aria-label="Type the passage here"
              className="absolute inset-0 -z-10 opacity-0"
            />
            {!focused && !result && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-[28px] bg-beige-50/60 backdrop-blur-[2px]">
                <p className="rounded-2xl bg-maroon-800 px-4 py-2 text-[14px] font-semibold text-beige-50 shadow-glow">{startedAt ? "Click here to continue typing" : "Click here and start typing — the timer starts with your first key"}</p>
              </div>
            )}
          </div>

          {/* Result */}
          <AnimatePresence>
            {result && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5">
                <Panel>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-gold-300 to-gold-500 text-maroon-950 shadow-glow">
                      {result.wpm >= best && result.wpm > 0 ? <Trophy className="size-8" /> : <Award className="size-8" />}
                    </span>
                    <div>
                      <p className="font-display text-3xl font-semibold text-maroon-900">{result.wpm} WPM</p>
                      <p className="text-[14px] text-ink-600">
                        {result.completed ? `Finished the passage in ${result.seconds}s` : "Time's up!"} · {result.accuracy}% accuracy
                        {result.wpm >= best && result.wpm > 0 ? " · new personal best 🎉" : ""}
                      </p>
                    </div>
                    <div className="ml-auto flex gap-2">
                      <Button variant="secondary" onClick={() => { reset(); setTimeout(() => inputRef.current?.focus(), 30); }}>
                        <RotateCcw className="size-4" /> Try again
                      </Button>
                      <Button onClick={generate} loading={loading}>
                        <Sparkles className="size-4" /> New passage
                      </Button>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 sm:grid-cols-4">
                    <Stat icon={Gauge} label="Net WPM" value={String(result.wpm)} />
                    <Stat icon={Zap} label="Raw WPM" value={String(result.raw)} />
                    <Stat icon={Target} label="Correct chars" value={String(result.correct)} />
                    <Stat icon={CircleAlert} label="Errors" value={String(mistakes)} />
                  </div>
                  {result.samples.length > 1 && (
                    <div className="mt-4">
                      <p className="text-[11.5px] font-bold tracking-[0.14em] text-ink-500 uppercase">Speed over time</p>
                      <Sparkline values={result.samples} />
                    </div>
                  )}
                </Panel>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* History */}
      {history.length > 0 && (
        <Panel className="mt-5">
          <p className="mb-3 text-[12px] font-bold tracking-[0.14em] text-ink-600 uppercase">Recent tests</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="text-[11.5px] tracking-wide text-ink-500 uppercase">
                <tr>
                  <th className="py-1.5 pr-4">When</th>
                  <th className="pr-4">Level</th>
                  <th className="pr-4">Time</th>
                  <th className="pr-4">WPM</th>
                  <th className="pr-4">Accuracy</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 10).map((h) => (
                  <tr key={h.at} className="border-t border-maroon-900/8">
                    <td className="py-2 pr-4 text-ink-600">{new Date(h.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="pr-4 capitalize">{h.level}</td>
                    <td className="pr-4">{h.minutes} min</td>
                    <td className="pr-4 font-bold text-maroon-800">{h.wpm}</td>
                    <td className="pr-4">{h.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {loading && !passage && (
        <div className="mt-8 flex items-center justify-center gap-2 text-ink-600">
          <Loader2 className="size-5 animate-spin text-maroon-600" /> Writing a passage for you…
        </div>
      )}
    </div>
  );
}
