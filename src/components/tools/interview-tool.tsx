"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Download,
  Loader2,
  Mic,
  PhoneOff,
  Play,
  Printer,
  RotateCcw,
  SkipForward,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Video,
  Volume2,
  XCircle,
} from "lucide-react";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { AttachFile } from "@/components/docs/attach-file";
import { useJsonStream } from "@/components/docs/use-json-stream";
import { Button } from "@/components/ui/button";
import { ChoiceGrid, Panel, ToolHeader } from "@/components/tools/tool-page";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";
import { useToast } from "@/components/ui/toast";
import { LogoMark } from "@/components/brand/logo";
import { toPayload } from "@/lib/documents/payload";
import { cn, downloadText } from "@/lib/utils";

type Question = { type: string; question: string; expected_points: string[] };
type QuestionSet = { candidate: string; role: string; questions: Question[] };
type Answer = { transcript: string; seconds: number; wpm: number; fillers: number; videoUrl?: string; frame?: string };
type Report = {
  overall_score: number;
  verdict: string;
  score_explanation: string;
  scores: { technical: number; communication: number; confidence: number; relevance: number; structure: number };
  per_question: { verdict: "correct" | "partially correct" | "incorrect"; score: number; feedback: string; ideal_answer: string }[];
  positives: string[];
  negatives: string[];
  improvements: { area: string; how: string }[];
  body_language: string;
  next_steps: string[];
};
type Phase = "setup" | "preparing" | "live" | "evaluating" | "report";

const FILLERS = /\b(um+|uh+|erm|hmm+|like|basically|actually|literally|you know|i mean|sort of|kind of)\b/gi;
const MAX_ANSWER_SECONDS = 180;

// ── Browser speech helpers ───────────────────────────────────────
type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: SpeechRecognitionResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
const RecCtor = () => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  return (
    voices.find((v) => /en-IN/i.test(v.lang) && /female|google/i.test(v.name)) ??
    voices.find((v) => /en-IN/i.test(v.lang)) ??
    voices.find((v) => /Google UK English Female|Microsoft (Aria|Jenny|Neerja)/i.test(v.name)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    null
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const color = score >= 75 ? "#15803d" : score >= 55 ? "#c99a45" : "#b02a3e";
  return (
    <div className="relative size-36">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(122 21 38 / 0.1)" strokeWidth="10" />
        <motion.circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * Math.max(0, Math.min(100, score))) / 100 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display text-4xl font-semibold text-maroon-900">{Math.round(score)}</p>
          <p className="text-[11px] font-semibold text-ink-500">out of 100</p>
        </div>
      </div>
    </div>
  );
}

function reportMarkdown(role: string, qs: Question[], answers: Answer[], r: Partial<Report>) {
  const lines = [`# Mock interview report — ${role}`, "", `**Overall score:** ${r.overall_score}/100 · **Verdict:** ${r.verdict}`, "", r.score_explanation ?? "", ""];
  if (r.scores) lines.push("## Scores", ...Object.entries(r.scores).map(([k, v]) => `- ${k}: ${v}/100`), "");
  qs.forEach((q, i) => {
    const pq = r.per_question?.[i];
    lines.push(`## Q${i + 1}. ${q.question}`, `**Your answer:** ${answers[i]?.transcript || "(no answer)"}`, "");
    if (pq) lines.push(`**Verdict:** ${pq.verdict} (${pq.score}/10)`, `**Feedback:** ${pq.feedback}`, `**Ideal answer:** ${pq.ideal_answer}`, "");
  });
  const list = (t: string, xs?: string[]) => xs?.length && lines.push(`## ${t}`, ...xs.map((x) => `- ${x}`), "");
  list("Positives", r.positives);
  list("Negatives", r.negatives);
  if (r.improvements?.length) lines.push("## How to improve", ...r.improvements.map((x) => `- **${x.area}:** ${x.how}`), "");
  if (r.body_language) lines.push("## Body language", r.body_language, "");
  list("Next steps", r.next_steps);
  return lines.join("\n");
}

export function InterviewTool({ openId }: { openId?: string }) {
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>("setup");
  const [role, setRole] = useState("Software Engineer");
  const [company, setCompany] = useState("Product-based MNC");
  const [difficulty, setDifficulty] = useState("Medium");
  const [count, setCount] = useState(6);
  const [resumeText, setResumeText] = useState("");
  const upload = useDocumentUpload();
  const qReq = useJsonStream<QuestionSet>("/api/ai/interview/questions");
  const evalReq = useJsonStream<Report>("/api/ai/interview/evaluate");

  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<"asking" | "answering" | "idle">("idle");
  const [transcript, setTranscript] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [openQ, setOpenQ] = useState<number | null>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recRef = useRef<Rec | null>(null);
  const listeningRef = useRef(false);
  const finalTextRef = useRef("");
  const startedAtRef = useRef(0);
  const frameRef = useRef<string | undefined>(undefined);
  const pendingSave = useRef(false);
  const latestQuestionsRef = useRef<Question[]>([]);
  const latestAnswersRef = useRef<Answer[]>([]);
  const speakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const askTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechSupported = useMemo(() => Boolean(RecCtor()), []);

  // ── Camera & microphone ────────────────────────────────────────
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  async function enableCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: true });
      streamRef.current = stream;
      setCameraOn(true);
      setCameraError(null);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      const name = (err as DOMException)?.name;
      setCameraError(
        name === "NotAllowedError"
          ? "Camera/microphone permission was blocked. Allow it in your browser's site settings and try again."
          : "No camera or microphone was found. You can still do the interview by typing answers.",
      );
    }
  }

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(
    () => () => {
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      if (askTimerRef.current) clearTimeout(askTimerRef.current);
      if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);
      listeningRef.current = false;
      window.speechSynthesis?.cancel();
      recRef.current?.abort();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  // ── Speaking the question (with safety timeout so TTS can never hang the interview) ──
  const speak = useCallback((text: string, onEnd: () => void) => {
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (speakTimerRef.current) {
        clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }
      onEnd();
    };
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) {
      finish();
      return;
    }
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const voice = pickVoice();
      if (voice) u.voice = voice;
      u.rate = 0.98;
      u.onend = finish;
      u.onerror = finish;
      // Fallback: Chrome/Edge sometimes drop onend silently — auto-advance to answering.
      speakTimerRef.current = setTimeout(finish, Math.min(18_000, Math.max(4_000, text.length * 75)));
      synth.speak(u);
    } catch {
      finish();
    }
  }, []);

  // ── Recording an answer ───────────────────────────────────────
  const startListening = useCallback(() => {
    const Ctor = RecCtor();
    if (!Ctor) return;
    if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);
    listeningRef.current = true;
    const run = () => {
      if (!listeningRef.current) return;
      const rec = new Ctor();
      rec.lang = "en-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalTextRef.current += `${r[0].transcript} `;
          else interim += r[0].transcript;
        }
        setTranscript((finalTextRef.current + interim).replace(/\s+/g, " ").trimStart());
      };
      rec.onerror = (e) => {
        // Stop restart loop on fatal permission/hardware errors.
        if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") {
          listeningRef.current = false;
        }
      };
      // Browsers stop recognition after silences — restart gently until the answer ends.
      rec.onend = () => {
        if (!listeningRef.current) return;
        recRestartTimerRef.current = setTimeout(() => {
          if (!listeningRef.current) return;
          try {
            run();
          } catch {
            /* ignore */
          }
        }, 250);
      };
      recRef.current = rec;
      try {
        rec.start();
      } catch {
        /* already started */
      }
    };
    run();
  }, []);

  const beginAnswer = useCallback(() => {
    finalTextRef.current = "";
    frameRef.current = undefined;
    setTranscript("");
    setElapsed(0);
    startedAtRef.current = Date.now();
    setStage("answering");
    chunksRef.current = [];
    if (streamRef.current && typeof MediaRecorder !== "undefined") {
      const type = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      try {
        const rec = new MediaRecorder(streamRef.current, type ? { mimeType: type, videoBitsPerSecond: 900_000 } : undefined);
        rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
        rec.start(1000);
        recorderRef.current = rec;
      } catch {
        recorderRef.current = null;
      }
    }
    startListening();
  }, [startListening]);

  const captureFrame = useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return undefined;
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = Math.round((480 * v.videoHeight) / v.videoWidth);
    canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72).split(",")[1];
  }, []);

  // Timer + a snapshot halfway through the answer (for body-language feedback).
  useEffect(() => {
    if (stage !== "answering") return;
    const t = setInterval(() => {
      const s = Math.round((Date.now() - startedAtRef.current) / 1000);
      setElapsed(s);
      if (!frameRef.current && s >= 6) frameRef.current = captureFrame();
    }, 500);
    return () => clearInterval(t);
  }, [stage, captureFrame]);

  const askQuestion = useCallback(
    (i: number, list = questions) => {
      const q = list[i];
      if (!q) return;
      setIndex(i);
      setStage("asking");
      setTranscript("");
      speak(q.question, () => beginAnswer());
    },
    [questions, speak, beginAnswer],
  );

  const finishAnswer = useCallback(async (): Promise<Answer> => {
    if (recRestartTimerRef.current) {
      clearTimeout(recRestartTimerRef.current);
      recRestartTimerRef.current = null;
    }
    listeningRef.current = false;
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const frame = frameRef.current ?? captureFrame();
    const recorder = recorderRef.current;
    let videoUrl: string | undefined;
    if (recorder && recorder.state !== "inactive") {
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
        recorder.stop();
      });
      if (chunksRef.current.length) videoUrl = URL.createObjectURL(new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" }));
    }
    recorderRef.current = null;
    // Give the recogniser a moment to deliver its final words.
    await new Promise((r) => setTimeout(r, 350));
    const text = transcriptRef.current.trim();
    const words = text ? text.split(/\s+/).length : 0;
    return { transcript: text, seconds, wpm: Math.round((words / seconds) * 60), fillers: (text.match(FILLERS) ?? []).length, videoUrl, frame };
  }, [captureFrame]);

  const transcriptRef = useRef("");
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  // Auto-stop very long answers.
  useEffect(() => {
    if (stage === "answering" && elapsed >= MAX_ANSWER_SECONDS) nextQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- time-based trigger only
  }, [elapsed, stage]);

  async function nextQuestion() {
    if (stage !== "answering") return;
    setStage("idle");
    const answer = await finishAnswer();
    const all = [...answers];
    all[index] = answer;
    setAnswers(all);
    latestAnswersRef.current = all;
    if (index + 1 < questions.length) askQuestion(index + 1);
    else evaluate(all);
  }

  function evaluate(all: Answer[]) {
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (askTimerRef.current) {
      clearTimeout(askTimerRef.current);
      askTimerRef.current = null;
    }
    window.speechSynthesis?.cancel();
    stopCamera();
    const qs = latestQuestionsRef.current.length ? latestQuestionsRef.current : questions;
    latestAnswersRef.current = all;
    setPhase("evaluating");
    pendingSave.current = true;
    // Up to 8 evenly spread snapshots for body-language feedback.
    const withFrames = all.map((a, i) => ({ a, i })).filter((x) => x.a?.frame);
    const step = Math.max(1, Math.ceil(withFrames.length / 8));
    const frames = withFrames.filter((_, k) => k % step === 0).slice(0, 8);
    evalReq.start({
      role,
      company,
      qa: qs.map((q, i) => ({
        question: q.question,
        expected_points: q.expected_points,
        transcript: all[i]?.transcript ?? "",
        seconds: all[i]?.seconds ?? 0,
        wpm: all[i]?.wpm ?? 0,
        fillers: all[i]?.fillers ?? 0,
      })),
      documents: frames.map((x) => ({ kind: "image", name: `answer-${x.i + 1}.jpg`, base64: x.a.frame, mediaType: "image/jpeg" })),
    });
  }

  // ── Starting the interview ─────────────────────────────────────
  function prepare() {
    if (!upload.doc && !resumeText.trim()) {
      toast({ kind: "error", title: "Add your resume", description: "Upload your resume or paste its text to start." });
      return;
    }
    setPhase("preparing");
    qReq.start({ role, company, difficulty, count, resumeText, document: upload.doc ? toPayload(upload.doc) : undefined });
  }

  useEffect(() => {
    if (phase !== "preparing") return;
    if (qReq.status === "error" || qReq.status === "stopped") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- return to setup if preparation failed
      setPhase("setup");
      if (qReq.notice) toast({ kind: "error", title: "Couldn't prepare the interview", description: qReq.notice.message });
      return;
    }
    if (qReq.status !== "done") return;
    const list = (qReq.data?.questions ?? []).filter((q): q is Question => Boolean(q?.question));
    if (!list.length) {
      setPhase("setup");
      toast({ kind: "error", title: "No questions were generated", description: "Please try again." });
      return;
    }
    setQuestions(list);
    latestQuestionsRef.current = list;
    setAnswers([]);
    latestAnswersRef.current = [];
    setPhase("live");
    if (askTimerRef.current) clearTimeout(askTimerRef.current);
    askTimerRef.current = setTimeout(() => askQuestion(0, list), 500);
  }, [phase, qReq.status, qReq.data, qReq.notice, toast, askQuestion]);

  // ── History ───────────────────────────────────────────────────
  const history = useResultHistory({
    tool: "interview",
    openId,
    onOpen: (conv) => {
      const meta = conv.meta as { role?: string; company?: string; questions?: Question[]; answers?: Answer[] };
      pendingSave.current = false;
      setRole(meta.role ?? role);
      setCompany(meta.company ?? company);
      setQuestions(meta.questions ?? []);
      setAnswers(meta.answers ?? []);
      evalReq.load(conv.messages.find((m) => m.role === "assistant")?.content ?? "");
      setPhase("report");
    },
    onNew: () => restart(),
  });
  const { save } = history;

  useEffect(() => {
    if (phase !== "evaluating") return;
    if (evalReq.status === "done" && evalReq.data?.overall_score !== undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- show the report once grading finishes
      setPhase("report");
      if (pendingSave.current) {
        pendingSave.current = false;
        const qs = latestQuestionsRef.current.length ? latestQuestionsRef.current : questions;
        const ans = latestAnswersRef.current.length ? latestAnswersRef.current : answers;
        save(`Interview — ${role} (${evalReq.data.overall_score}/100)`, [{ role: "user", content: `Mock interview for ${role}` }, { role: "assistant", content: evalReq.text }], {
          role,
          company,
          questions: qs,
          answers: ans.map(({ transcript, seconds, wpm, fillers }) => ({ transcript, seconds, wpm, fillers })),
        });
      }
    } else if (evalReq.status === "error") setPhase("report");
  }, [phase, evalReq.status, evalReq.data, evalReq.text, save, role, company, questions, answers]);

  function restart() {
    window.speechSynthesis?.cancel();
    listeningRef.current = false;
    recRef.current?.abort();
    answers.forEach((a) => a?.videoUrl && URL.revokeObjectURL(a.videoUrl));
    setAnswers([]);
    setQuestions([]);
    setStage("idle");
    setPhase("setup");
    qReq.reset();
    evalReq.reset();
  }

  function endEarly() {
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (stage === "answering") {
      finishAnswer().then((a) => {
        const all = [...answers];
        all[index] = a;
        const padded = all.slice(0, index + 1).concat(questions.slice(index + 1).map(() => ({ transcript: "", seconds: 0, wpm: 0, fillers: 0 })));
        setAnswers(padded);
        latestAnswersRef.current = padded;
        evaluate(padded);
      });
    } else {
      const padded = questions.map((_, i) => answers[i] ?? { transcript: "", seconds: 0, wpm: 0, fillers: 0 });
      setAnswers(padded);
      latestAnswersRef.current = padded;
      evaluate(padded);
    }
  }

  const q = questions[index];
  const report = evalReq.data;
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={Video}
        title="AI Interview Prep"
        subtitle="A spoken, on-camera mock interview from your resume"
        actions={phase !== "live" ? <HistoryButton onClick={history.openDrawer} /> : null}
      />
      {history.drawer}

      <AnimatePresence mode="wait" initial={false}>
        {(phase === "setup" || phase === "preparing") && (
          <motion.div key="setup" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-7 grid items-start gap-6 lg:grid-cols-[1fr_420px]">
            <div className="space-y-5">
              <Panel>
                <p className="mb-3 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">1 · Your resume</p>
                <AttachFile upload={upload} label="Upload resume (PDF, DOCX…)" disabled={phase === "preparing"} />
                {!upload.doc && (
                  <textarea
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    maxLength={60000}
                    rows={4}
                    placeholder="…or paste your resume text here"
                    className="mt-3 w-full resize-none rounded-2xl border border-maroon-900/12 bg-white/85 px-4 py-3 text-[13.5px] outline-none focus:border-maroon-500/50"
                  />
                )}
              </Panel>
              <Panel>
                <p className="mb-3 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">2 · Interview setup</p>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Target role"
                  className="h-11 w-full rounded-2xl border border-maroon-900/12 bg-white/85 px-4 text-[14px] outline-none focus:border-maroon-500/50"
                />
                <p className="mt-4 mb-2 text-[12.5px] font-semibold text-ink-600">Company type</p>
                <ChoiceGrid
                  layoutId="iv-company"
                  columns={2}
                  value={company}
                  onChange={setCompany}
                  options={[
                    { value: "Product-based MNC", label: "Product MNC", hint: "Google, Microsoft, Amazon" },
                    { value: "Service-based MNC", label: "Service MNC", hint: "TCS, Infosys, Accenture" },
                    { value: "High-growth startup", label: "Startup", hint: "Fast-paced, hands-on" },
                    { value: "Public sector / PSU", label: "PSU / Govt", hint: "Technical + HR panel" },
                  ]}
                />
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-[12.5px] font-semibold text-ink-600">Difficulty</p>
                    <ChoiceGrid
                      layoutId="iv-diff"
                      columns={3}
                      value={difficulty}
                      onChange={setDifficulty}
                      options={["Easy", "Medium", "Hard"].map((d) => ({ value: d, label: d }))}
                    />
                  </div>
                  <div>
                    <p className="mb-2 text-[12.5px] font-semibold text-ink-600">Questions</p>
                    <ChoiceGrid layoutId="iv-count" columns={3} value={count} onChange={setCount} options={[5, 6, 8].map((n) => ({ value: n, label: String(n) }))} />
                  </div>
                </div>
              </Panel>
            </div>
            <div className="space-y-5 lg:sticky lg:top-6">
              <Panel>
                <p className="mb-3 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">3 · Camera & microphone</p>
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink-950">
                  {cameraOn ? (
                    <video ref={attachVideo} muted playsInline className="size-full -scale-x-100 object-cover" />
                  ) : (
                    <div className="grid size-full place-items-center text-center text-beige-200/70">
                      <div>
                        <CameraOff className="mx-auto size-10" />
                        <p className="mt-2 text-[13px]">Camera is off</p>
                      </div>
                    </div>
                  )}
                </div>
                {!cameraOn && (
                  <Button className="mt-3 w-full" variant="secondary" onClick={enableCamera}>
                    <Camera className="size-4" /> Turn on camera & mic
                  </Button>
                )}
                {cameraError && <p className="mt-2 text-[12.5px] font-medium text-maroon-700">{cameraError}</p>}
                <ul className="mt-3 space-y-1.5 text-[12.5px] text-ink-600">
                  <li className="flex items-center gap-2">
                    <Volume2 className="size-3.5 text-maroon-600" /> The interviewer speaks each question aloud — turn your volume up.
                  </li>
                  <li className="flex items-center gap-2">
                    <Mic className={cn("size-3.5", speechSupported ? "text-emerald-600" : "text-gold-500")} />
                    {speechSupported ? "Your spoken answers are transcribed live." : "Live transcription isn't supported in this browser — use Chrome or Edge, or type your answers."}
                  </li>
                  <li className="flex items-center gap-2">
                    <Video className="size-3.5 text-maroon-600" /> Each answer is recorded on this device only — you can replay or download it.
                  </li>
                </ul>
              </Panel>
              <Button size="lg" className="w-full" onClick={prepare} loading={phase === "preparing"} disabled={phase === "preparing"}>
                {phase === "preparing" ? "Preparing questions from your resume…" : (
                  <>
                    <Play className="size-4" /> Start interview
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        )}

        {phase === "live" && q && (
          <motion.div key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-maroon-700 px-3 py-1 text-[12.5px] font-bold text-beige-50">
                  Question {index + 1} of {questions.length}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-ink-600 capitalize shadow-soft">{q.type}</span>
              </div>
              <Button variant="danger" size="sm" onClick={endEarly}>
                <PhoneOff className="size-4" /> End interview
              </Button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-maroon-900/8">
              <div className="h-full rounded-full bg-gradient-to-r from-maroon-500 to-gold-400 transition-all" style={{ width: `${(index / questions.length) * 100}%` }} />
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <div className="grain relative flex min-h-[380px] flex-col overflow-hidden rounded-[28px] bg-[radial-gradient(120%_120%_at_0%_0%,#7a1526_0%,#3d0911_60%,#1f0408_100%)] p-6 text-beige-50 shadow-lift">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <LogoMark className="size-12" />
                    {stage === "asking" && <span className="absolute -inset-1.5 animate-pulse-ring rounded-2xl border-2 border-gold-300/70" />}
                  </div>
                  <div>
                    <p className="font-semibold">Campus Buddy Interviewer</p>
                    <p className="text-[12px] text-beige-200/70">{stage === "asking" ? "Speaking…" : stage === "answering" ? "Listening to your answer" : "…"}</p>
                  </div>
                </div>
                <div className="my-auto py-8">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={index}
                      initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      className="font-display text-[1.6rem] leading-snug font-semibold"
                    >
                      “{q.question}”
                    </motion.p>
                  </AnimatePresence>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => speak(q.question, () => {})} className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-2 text-[12.5px] font-semibold hover:bg-white/20">
                    <RotateCcw className="size-3.5" /> Repeat question
                  </button>
                  {stage === "asking" && (
                    <button
                      onClick={() => {
                        if (speakTimerRef.current) {
                          clearTimeout(speakTimerRef.current);
                          speakTimerRef.current = null;
                        }
                        window.speechSynthesis?.cancel();
                        beginAnswer();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gold-300 px-3 py-2 text-[12.5px] font-bold text-maroon-950 hover:brightness-105"
                    >
                      <SkipForward className="size-3.5" /> Answer now
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-ink-950 shadow-lift">
                  {cameraOn ? (
                    <video ref={attachVideo} muted playsInline className="size-full -scale-x-100 object-cover" />
                  ) : (
                    <div className="grid size-full place-items-center text-[13px] text-beige-200/70">Camera off — answering by voice/text only</div>
                  )}
                  {stage === "answering" && (
                    <span className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[12px] font-bold text-white backdrop-blur">
                      <span className="size-2.5 animate-pulse rounded-full bg-red-500" /> REC {mmss(elapsed)}
                    </span>
                  )}
                </div>
                <div className="rounded-2xl border border-maroon-900/10 bg-white/85 p-3">
                  <p className="mb-1.5 text-[11px] font-bold tracking-[0.14em] text-ink-500 uppercase">
                    {speechSupported ? "Live transcript (you can edit it)" : "Type your answer"}
                  </p>
                  <textarea
                    value={transcript}
                    onChange={(e) => {
                      setTranscript(e.target.value);
                      finalTextRef.current = e.target.value + " ";
                    }}
                    rows={4}
                    placeholder={stage === "answering" ? (speechSupported ? "Start speaking…" : "Type your answer here…") : "Waiting for the question…"}
                    className="w-full resize-none bg-transparent text-[14px] leading-relaxed outline-none"
                  />
                </div>
                <Button size="lg" className="w-full" onClick={nextQuestion} disabled={stage !== "answering"}>
                  <CheckCircle2 className="size-4" /> {index + 1 < questions.length ? "Done — next question" : "Done — finish interview"}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {phase === "evaluating" && (
          <motion.div key="eval" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Panel className="mt-7 flex flex-col items-center py-20 text-center">
              <Loader2 className="size-12 animate-spin text-maroon-600" />
              <p className="mt-5 font-display text-2xl font-semibold text-maroon-900">The panel is reviewing your interview…</p>
              <p className="mt-2 text-[14px] text-ink-500">Checking each answer, your communication, confidence and body language.</p>
            </Panel>
          </motion.div>
        )}

        {phase === "report" && (
          <motion.div key="report" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-7 space-y-6">
            {evalReq.notice && (
              <p className="flex items-center gap-2 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
                <CircleAlert className="size-4" /> {evalReq.notice.message}
                <button onClick={() => evaluate(answers)} className="ml-auto font-bold hover:underline">
                  Retry grading
                </button>
              </p>
            )}
            {report?.overall_score !== undefined && (
              <>
                <Panel>
                  <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
                    <ScoreRing score={report.overall_score} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Mock interview · {role}</p>
                      <h2 className="font-display text-3xl font-semibold text-maroon-900">{report.verdict}</h2>
                      <p className="mt-2 text-[14px] leading-relaxed text-ink-700">{report.score_explanation}</p>
                      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                        {Object.entries(report.scores ?? {}).map(([k, v]) => (
                          <div key={k} className="rounded-2xl bg-white/80 px-3 py-2.5">
                            <p className="text-[11px] font-bold text-ink-500 capitalize">{k}</p>
                            <p className="font-display text-xl font-semibold text-maroon-900">{v}</p>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-maroon-900/8">
                              <motion.div className="h-full rounded-full bg-gradient-to-r from-maroon-500 to-gold-400" initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 1 }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="no-print mt-5 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" shimmer={false} onClick={() => downloadText(`interview-report-${role.replace(/\W+/g, "-")}.md`, reportMarkdown(role, questions, answers, report), "text/markdown")}>
                      <Download className="size-4" /> Download report
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => window.print()}>
                      <Printer className="size-4" /> Print / PDF
                    </Button>
                    <Button size="sm" variant="ghost" onClick={restart}>
                      <Sparkles className="size-4" /> New interview
                    </Button>
                  </div>
                </Panel>

                <div className="grid gap-6 lg:grid-cols-2">
                  <Panel>
                    <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-emerald-700 uppercase">
                      <ThumbsUp className="size-4" /> Positives
                    </p>
                    <ul className="space-y-2 text-[13.5px] text-ink-700">
                      {(report.positives ?? []).filter(Boolean).map((p, i) => (
                        <li key={i}>✓ {p}</li>
                      ))}
                    </ul>
                  </Panel>
                  <Panel>
                    <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-maroon-700 uppercase">
                      <ThumbsDown className="size-4" /> Negatives
                    </p>
                    <ul className="space-y-2 text-[13.5px] text-ink-700">
                      {(report.negatives ?? []).filter(Boolean).map((p, i) => (
                        <li key={i}>✗ {p}</li>
                      ))}
                    </ul>
                  </Panel>
                </div>

                <Panel>
                  <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                    <TrendingUp className="size-4 text-maroon-600" /> How to improve
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {(report.improvements ?? []).filter((x) => x?.area).map((x, i) => (
                      <div key={i} className="rounded-2xl bg-white/80 p-4">
                        <p className="font-semibold text-ink-900">{x.area}</p>
                        <p className="mt-1 text-[13px] text-ink-700">{x.how}</p>
                      </div>
                    ))}
                  </div>
                  {report.body_language && (
                    <p className="mt-4 rounded-2xl bg-gold-300/20 px-4 py-3 text-[13.5px] text-ink-800">
                      <span className="font-bold">Body language:</span> {report.body_language}
                    </p>
                  )}
                  {(report.next_steps?.length ?? 0) > 0 && (
                    <ul className="mt-4 space-y-1.5 text-[13.5px] text-ink-700">
                      {report.next_steps!.filter(Boolean).map((s, i) => (
                        <li key={i}>
                          <span className="font-bold text-maroon-700">{i + 1}.</span> {s}
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>

                <Panel>
                  <p className="mb-3 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">Question-by-question</p>
                  <div className="space-y-2">
                    {questions.map((qq, i) => {
                      const pq = report.per_question?.[i];
                      const a = answers[i];
                      const VerdictIcon = pq?.verdict === "correct" ? CheckCircle2 : pq?.verdict === "incorrect" ? XCircle : CircleAlert;
                      return (
                        <div key={i} className="overflow-hidden rounded-2xl border border-maroon-900/10 bg-white/80">
                          <button onClick={() => setOpenQ(openQ === i ? null : i)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
                            <VerdictIcon
                              className={cn(
                                "size-5 shrink-0",
                                pq?.verdict === "correct" ? "text-emerald-600" : pq?.verdict === "incorrect" ? "text-maroon-600" : "text-gold-500",
                              )}
                            />
                            <span className="min-w-0 flex-1 text-[14px] font-semibold text-ink-900">
                              Q{i + 1}. {qq.question}
                            </span>
                            {pq && <span className="shrink-0 rounded-full bg-maroon-50 px-2.5 py-0.5 text-[12px] font-bold text-maroon-800">{pq.score}/10</span>}
                            <ChevronDown className={cn("size-4 shrink-0 text-ink-400 transition-transform", openQ === i && "rotate-180")} />
                          </button>
                          {openQ === i && (
                            <div className="grid gap-4 border-t border-maroon-900/8 p-4 lg:grid-cols-[320px_1fr]">
                              <div>
                                {a?.videoUrl ? (
                                  <>
                                    <video src={a.videoUrl} controls playsInline className="aspect-[4/3] w-full rounded-xl bg-ink-950 object-cover" />
                                    <a href={a.videoUrl} download={`answer-${i + 1}.webm`} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-maroon-700 hover:underline">
                                      <Download className="size-3.5" /> Download recording
                                    </a>
                                  </>
                                ) : (
                                  <div className="grid aspect-[4/3] place-items-center rounded-xl bg-maroon-900/[0.05] px-4 text-center text-[12.5px] text-ink-500">
                                    No recording {a ? "(camera was off or this is a saved report)" : "(not answered)"}
                                  </div>
                                )}
                                {a && (
                                  <p className="mt-2 text-[11.5px] text-ink-500">
                                    {a.seconds}s · {a.wpm} words/min · {a.fillers} filler words
                                  </p>
                                )}
                              </div>
                              <div className="space-y-3 text-[13.5px]">
                                <div>
                                  <p className="text-[11px] font-bold tracking-[0.14em] text-ink-500 uppercase">Your answer</p>
                                  <p className="mt-1 text-ink-800">{a?.transcript || <span className="text-ink-400 italic">No answer recorded.</span>}</p>
                                </div>
                                {pq && (
                                  <>
                                    <div>
                                      <p className="text-[11px] font-bold tracking-[0.14em] text-ink-500 uppercase">Verdict · {pq.verdict}</p>
                                      <p className="mt-1 text-ink-700">{pq.feedback}</p>
                                    </div>
                                    <div className="rounded-xl border-l-4 border-emerald-600/60 bg-emerald-50/70 px-3.5 py-2.5">
                                      <p className="text-[11px] font-bold tracking-[0.14em] text-emerald-800 uppercase">Ideal answer (verified)</p>
                                      <p className="mt-1 whitespace-pre-wrap text-ink-800">{pq.ideal_answer}</p>
                                    </div>
                                    {qq.expected_points?.length > 0 && (
                                      <div className="rounded-xl bg-maroon-900/[0.04] px-3.5 py-2.5">
                                        <p className="text-[11px] font-bold tracking-[0.14em] text-ink-500 uppercase">Key points expected</p>
                                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] text-ink-700">
                                          {qq.expected_points.map((pt, j) => (
                                            <li key={j}>{pt}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              </>
            )}
            {report?.overall_score === undefined && !evalReq.notice && evalReq.status !== "streaming" && (
              <Panel className="text-center">
                <p className="text-[14px] text-ink-600">No report yet.</p>
                <Button className="mt-3" onClick={restart}>
                  <Square className="size-3.5" /> Start a new interview
                </Button>
              </Panel>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
