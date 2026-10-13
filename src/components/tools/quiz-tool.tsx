"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { parse, Allow } from "partial-json";
import {
  Check,
  ChevronDown,
  CircleAlert,
  Copy,
  Download,
  Eye,
  EyeOff,
  ListChecks,
  Printer,
  RotateCcw,
  Sparkles,
  Square,
  Trophy,
  X,
} from "lucide-react";
import { Dropzone, useDocumentUpload } from "@/components/docs/dropzone";
import { useStreamRequest } from "@/components/docs/use-stream-request";
import { Markdown } from "@/components/chat/markdown";
import { Button } from "@/components/ui/button";
import { ChoiceGrid, Panel, StepLabel, ToolHeader } from "@/components/tools/tool-page";
import {
  DIFFICULTIES,
  QUESTION_COUNTS,
  QUESTION_TYPES,
  maxQuestionsFor,
  type Difficulty,
  type QuestionType,
  type QuizQuestion,
  type QuizSet,
} from "@/lib/ai/catalog";
import { toPayload } from "@/lib/documents/payload";
import { cn, downloadText } from "@/lib/utils";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";

const TYPE_LABEL: Record<QuizQuestion["type"], string> = {
  mcq: "MCQ",
  very_short: "Very short",
  short: "Short answer",
  long: "Long answer",
};

const DIFFICULTY_STYLE: Record<QuizQuestion["difficulty"], string> = {
  easy: "bg-emerald-50 text-emerald-800 border-emerald-600/20",
  medium: "bg-gold-300/25 text-ink-800 border-gold-500/30",
  hard: "bg-maroon-50 text-maroon-800 border-maroon-500/25",
};

function parseQuiz(text: string): Partial<QuizSet> {
  if (!text.trim()) return {};
  try {
    return parse(text, Allow.ALL) as Partial<QuizSet>;
  } catch {
    return {};
  }
}

const isComplete = (q: Partial<QuizQuestion>): q is QuizQuestion =>
  typeof q.question === "string" &&
  typeof q.answer === "string" &&
  typeof q.explanation === "string" &&
  Array.isArray(q.options) &&
  typeof q.correct_option === "number";

function asText(set: Partial<QuizSet>, questions: QuizQuestion[]) {
  const lines = [`# ${set.title ?? "Question set"}`, ""];
  questions.forEach((q, i) => {
    lines.push(`Q${i + 1}. ${q.question}  [${TYPE_LABEL[q.type]} · ${q.difficulty}]`);
    if (q.type === "mcq") q.options.forEach((o, j) => lines.push(`   ${String.fromCharCode(65 + j)}) ${o}`));
    lines.push("");
  });
  lines.push("", "## Answer key", "");
  questions.forEach((q, i) => {
    const answer = q.type === "mcq" ? `${String.fromCharCode(65 + q.correct_option)}) ${q.answer}` : q.answer;
    lines.push(`Q${i + 1}. ${answer}`);
    if (q.explanation) lines.push(`   ${q.type === "mcq" ? "Why" : "Key points"}: ${q.explanation}`);
    lines.push("");
  });
  return lines.join("\n");
}

const QuestionCard = memo(function QuestionCard({
  q,
  index,
  revealAll,
  writing,
  picked,
  onPick,
}: {
  q: Partial<QuizQuestion>;
  index: number;
  revealAll: boolean;
  writing: boolean;
  picked: number | undefined;
  onPick: (i: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const isMcq = q.type === "mcq";
  const showAnswer = !writing && (revealAll || open || (isMcq && picked !== undefined));

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative overflow-hidden rounded-[26px] border bg-beige-50/90 p-5 shadow-soft sm:p-6",
        writing ? "border-maroon-500/30" : "border-maroon-900/10",
      )}
    >
      {writing && <span className="absolute inset-x-0 top-0 h-0.5 animate-shimmer bg-gradient-to-r from-transparent via-maroon-500 to-transparent" />}
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-maroon-600 to-maroon-800 font-mono text-[12px] font-bold text-beige-50">
          {index + 1}
        </span>
        {q.type && (
          <span className="rounded-full border border-maroon-900/10 bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-maroon-800">
            {TYPE_LABEL[q.type]}
          </span>
        )}
        {q.difficulty && DIFFICULTY_STYLE[q.difficulty] && (
          <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize", DIFFICULTY_STYLE[q.difficulty])}>
            {q.difficulty}
          </span>
        )}
        {q.topic && <span className="truncate text-[12px] font-medium text-ink-400">· {q.topic}</span>}
      </div>

      <div className="mt-3.5 text-[15.5px] font-semibold text-ink-900 [&_.md]:text-[15.5px] [&_.md]:text-ink-900">
        <Markdown content={q.question ?? ""} />
      </div>

      {isMcq && q.options && q.options.length > 0 && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {q.options.map((option, i) => {
            const isCorrect = i === q.correct_option;
            const isPicked = picked === i;
            const state = !showAnswer ? "idle" : isCorrect ? "correct" : isPicked ? "wrong" : "muted";
            return (
              <motion.button
                key={i}
                type="button"
                disabled={writing || picked !== undefined}
                onClick={() => onPick(i)}
                whileTap={{ scale: 0.98 }}
                animate={state === "wrong" ? { x: [0, -6, 6, -4, 4, 0] } : {}}
                transition={{ duration: 0.4 }}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border px-3.5 py-3 text-left text-[14px] transition-colors duration-300",
                  state === "idle" && "cursor-pointer border-maroon-900/12 bg-white/80 text-ink-800 hover:border-maroon-500/40 hover:bg-white",
                  state === "correct" && "border-emerald-600/40 bg-emerald-50 text-emerald-900",
                  state === "wrong" && "border-maroon-500/50 bg-maroon-50 text-maroon-900",
                  state === "muted" && "border-maroon-900/8 bg-white/50 text-ink-500",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-lg text-[12px] font-bold",
                    state === "correct" ? "bg-emerald-600 text-white" : state === "wrong" ? "bg-maroon-600 text-white" : "bg-maroon-900/8 text-maroon-800",
                  )}
                >
                  {state === "correct" ? <Check className="size-3.5" strokeWidth={3} /> : state === "wrong" ? <X className="size-3.5" strokeWidth={3} /> : String.fromCharCode(65 + i)}
                </span>
                <span className="pt-px">{option}</span>
              </motion.button>
            );
          })}
        </div>
      )}

      {!isMcq && !writing && (
        <button
          onClick={() => setOpen((o) => !o)}
          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-maroon-900/12 bg-white/80 px-3 py-1.5 text-[12.5px] font-bold text-maroon-800 transition hover:bg-white"
        >
          {showAnswer ? "Hide answer" : "Show answer"}
          <ChevronDown className={cn("size-3.5 transition-transform duration-300", showAnswer && "rotate-180")} />
        </button>
      )}

      <AnimatePresence initial={false}>
        {showAnswer && (q.answer || q.explanation) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-2xl border-l-4 border-emerald-600/60 bg-emerald-50/70 px-4 py-3.5">
              {!isMcq && q.answer && (
                <>
                  <p className="text-[11px] font-bold tracking-[0.16em] text-emerald-800 uppercase">Model answer</p>
                  <div className="mt-1.5 [&_.md]:text-[14px]">
                    <Markdown content={q.answer} />
                  </div>
                </>
              )}
              {q.explanation && (
                <div className={cn(!isMcq && q.answer && "mt-3 border-t border-emerald-700/10 pt-3")}>
                  <p className="text-[11px] font-bold tracking-[0.16em] text-emerald-800 uppercase">
                    {isMcq ? "Explanation" : "Marking points"}
                  </p>
                  <div className="mt-1.5 [&_.md]:text-[13.5px]">
                    <Markdown content={q.explanation} />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
});

export function QuizTool({ openId }: { openId?: string }) {
  const upload = useDocumentUpload();
  const req = useStreamRequest("/api/ai/questions");
  const [type, setType] = useState<QuestionType>("mcq");
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("mixed");
  const [revealAll, setRevealAll] = useState(false);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [copied, setCopied] = useState(false);
  const [requested, setRequested] = useState(0);
  const max = maxQuestionsFor(type);
  const busy = req.status === "streaming";

  const quiz = useMemo(() => parseQuiz(req.text), [req.text]);
  const all = ((quiz.questions ?? []) as Partial<QuizQuestion>[]).filter((q) => Boolean(q?.question));
  const complete = all.filter((q, i) => isComplete(q) && !(busy && i === all.length - 1)) as QuizQuestion[];
  const mcqIndexes = all.flatMap((q, i) => (q.type === "mcq" && isComplete(q) ? [i] : []));
  const answered = mcqIndexes.filter((i) => picks[i] !== undefined).length;
  const correct = mcqIndexes.filter((i) => picks[i] === all[i].correct_option).length;

  const [savedDocName, setSavedDocName] = useState<string | null>(null);
  const pending = useRef<{ docName: string; type: QuestionType; count: number; difficulty: Difficulty } | null>(null);

  const history = useResultHistory({
    tool: "quiz",
    openId,
    onOpen: (conv) => {
      const answer = conv.messages.find((m) => m.role === "assistant")?.content ?? "";
      const meta = conv.meta as { docName?: string; type?: QuestionType; count?: number; difficulty?: Difficulty };
      pending.current = null;
      upload.clear();
      setPicks({});
      setRevealAll(false);
      setSavedDocName(meta.docName ?? conv.title);
      if (meta.type && meta.type in QUESTION_TYPES) setType(meta.type);
      if (meta.count) setCount(meta.count);
      if (meta.difficulty) setDifficulty(meta.difficulty);
      setRequested(meta.count ?? 0);
      req.load(answer);
    },
    onNew: () => {
      pending.current = null;
      upload.clear();
      setSavedDocName(null);
      setPicks({});
      req.reset();
    },
  });

  // Save each finished question set to history.
  const { save } = history;
  useEffect(() => {
    if (req.status !== "done" || !pending.current || !req.text) return;
    const p = pending.current;
    pending.current = null;
    const label = `${p.count} ${QUESTION_TYPES[p.type].label}`;
    save(
      `${p.docName} — ${label} questions`,
      [
        { role: "user", content: `${label} questions (${p.difficulty}) from ${p.docName}` },
        { role: "assistant", content: req.text },
      ],
      { docName: p.docName, type: p.type, count: p.count, difficulty: p.difficulty },
    );
  }, [req.status, req.text, save]);

  function generate() {
    if (!upload.doc) return;
    setPicks({});
    setRevealAll(false);
    setSavedDocName(null);
    const n = Math.min(count, max);
    setRequested(n);
    pending.current = { docName: upload.doc.name, type, count: n, difficulty };
    req.start({ document: toPayload(upload.doc), type, count: n, difficulty });
  }

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(asText(quiz, complete));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  const docName = upload.doc?.name ?? savedDocName;
  const baseName = (docName ?? "document").replace(/\.[^.]+$/, "");

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={ListChecks}
        title="Doc-to-Questions Generator"
        subtitle="Turn any document into exam questions — with answers"
        actions={<HistoryButton onClick={history.openDrawer} />}
      />
      {history.drawer}

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[420px_1fr]">
        <div className="no-print space-y-5 xl:sticky xl:top-6">
          <Panel>
            <StepLabel n={1}>Upload</StepLabel>
            <Dropzone upload={upload} disabled={busy} />
          </Panel>
          <Panel>
            <StepLabel n={2}>Question type</StepLabel>
            <ChoiceGrid
              layoutId="quiz-type"
              columns={3}
              value={type}
              disabled={busy}
              onChange={(t) => {
                setType(t);
                setCount((c) => Math.min(c, maxQuestionsFor(t)));
              }}
              options={(Object.keys(QUESTION_TYPES) as QuestionType[]).map((k) => ({
                value: k,
                label: QUESTION_TYPES[k].label,
                hint: QUESTION_TYPES[k].hint,
              }))}
            />
            <div className="mt-5">
              <StepLabel n={3}>Number of questions</StepLabel>
              <div className="flex flex-wrap gap-2">
                {QUESTION_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={busy || n > max}
                    onClick={() => setCount(n)}
                    className={cn(
                      "h-10 min-w-12 cursor-pointer rounded-xl border px-3 font-mono text-[14px] font-bold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-35",
                      count === n
                        ? "border-maroon-700 bg-maroon-700 text-beige-50 shadow-[0_6px_16px_-6px_rgb(122_21_38/0.8)]"
                        : "border-maroon-900/12 bg-white/80 text-ink-700 hover:border-maroon-500/40",
                    )}
                  >
                    {n}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={max}
                  value={count}
                  disabled={busy}
                  onChange={(e) => setCount(Math.max(1, Math.min(max, Number(e.target.value) || 1)))}
                  aria-label="Custom number of questions"
                  className="h-10 w-20 rounded-xl border border-maroon-900/12 bg-white/80 px-3 font-mono text-[14px] font-bold text-ink-800 outline-none focus:border-maroon-500/50"
                />
              </div>
              {type === "long" && <p className="mt-2 text-[12px] text-ink-500">Long-answer sets are limited to {max} questions.</p>}
            </div>
            <div className="mt-5">
              <StepLabel n={4}>Difficulty</StepLabel>
              <ChoiceGrid
                layoutId="quiz-difficulty"
                columns={4}
                value={difficulty}
                disabled={busy}
                onChange={setDifficulty}
                options={DIFFICULTIES.map((d) => ({ value: d, label: d[0].toUpperCase() + d.slice(1) }))}
              />
            </div>
          </Panel>
          {busy ? (
            <Button size="lg" variant="secondary" className="w-full" onClick={req.stop}>
              <Square className="size-3.5 fill-current" /> Stop generating
            </Button>
          ) : (
            <Button size="lg" className="w-full" disabled={!upload.doc || Boolean(upload.loading)} onClick={generate}>
              <Sparkles className="size-[18px]" /> Generate {Math.min(count, max)} questions
            </Button>
          )}
        </div>

        <div className="min-w-0">
          {req.status === "idle" ? (
            <Panel className="flex min-h-[480px] flex-col items-center justify-center text-center">
              <motion.div
                animate={{ y: [0, -8, 0], rotate: [0, -3, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="grid size-20 place-items-center rounded-[28px] bg-gradient-to-br from-maroon-500 to-maroon-900 text-beige-50 shadow-glow"
              >
                <ListChecks className="size-9" />
              </motion.div>
              <p className="mt-7 font-display text-2xl font-semibold text-maroon-900">Your question paper appears here</p>
              <p className="mt-2 max-w-md text-[14px] text-ink-500">
                Choose MCQs, very short, short or long answers, pick how many, and Campus Buddy writes exam-quality questions with
                model answers — straight from your document.
              </p>
            </Panel>
          ) : (
            <div className="space-y-4">
              <Panel className="no-print">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
                      {busy ? "Writing questions…" : `${complete.length} questions`}
                    </p>
                    <p className="truncate font-display text-xl font-semibold text-maroon-900">{quiz.title || docName || "Question set"}</p>
                  </div>
                  {!busy && complete.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <Button variant={revealAll ? "primary" : "secondary"} size="sm" shimmer={false} onClick={() => setRevealAll((r) => !r)}>
                        {revealAll ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        {revealAll ? "Hide answers" : "Reveal all answers"}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={copyAll}>
                        {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />} Copy
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => downloadText(`${baseName}-questions.md`, asText(quiz, complete), "text/markdown")}>
                        <Download className="size-4" /> .md
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRevealAll(true);
                          setTimeout(() => window.print(), 400);
                        }}
                      >
                        <Printer className="size-4" /> Print
                      </Button>
                    </div>
                  )}
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-maroon-900/8">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-maroon-500 via-maroon-600 to-gold-400"
                    animate={{ width: `${requested ? Math.min(100, (all.length / requested) * 100) : 0}%` }}
                    transition={{ type: "spring", stiffness: 120, damping: 24 }}
                  />
                </div>
                {mcqIndexes.length > 0 && !busy && (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/70 px-4 py-3">
                    <Trophy className="size-5 text-gold-500" />
                    <p className="flex-1 text-[13.5px] text-ink-700">
                      Practice score: <span className="font-bold text-maroon-800">{correct}</span> / {answered} answered
                      <span className="text-ink-400"> · {mcqIndexes.length} MCQs</span>
                    </p>
                    {answered > 0 && (
                      <button onClick={() => setPicks({})} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-maroon-700 hover:underline">
                        <RotateCcw className="size-3.5" /> Reset
                      </button>
                    )}
                  </div>
                )}
              </Panel>

              {busy && all.length === 0 && (
                <Panel className="flex flex-col items-center py-16 text-center">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                    className="size-14 rounded-full border-4 border-maroon-900/10 border-t-maroon-600"
                  />
                  <p className="mt-6 font-display text-xl font-semibold text-maroon-900">Studying your document…</p>
                  <p className="mt-1 text-[13.5px] text-ink-500">Questions will appear here one by one.</p>
                </Panel>
              )}

              {all.map((q, i) => (
                <QuestionCard
                  key={i}
                  q={q}
                  index={i}
                  revealAll={revealAll}
                  writing={busy && i === all.length - 1}
                  picked={picks[i]}
                  onPick={(choice) => setPicks((p) => ({ ...p, [i]: choice }))}
                />
              ))}

              {req.notice && (
                <div className="flex items-center gap-3 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
                  <CircleAlert className="size-4 shrink-0" />
                  <span className="flex-1">{req.notice.message}</span>
                  {upload.doc && (
                    <button onClick={generate} className="inline-flex items-center gap-1 font-bold hover:underline">
                      <RotateCcw className="size-3.5" /> Retry
                    </button>
                  )}
                </div>
              )}
              {req.status === "stopped" && <p className="text-[12.5px] text-ink-400 italic">Stopped — showing the questions written so far.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
