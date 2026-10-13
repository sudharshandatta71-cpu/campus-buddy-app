"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock,
  Eye,
  FolderGit2,
  Lightbulb,
  Link2,
  Loader2,
  PlayCircle,
  Route,
  Sparkles,
  Square,
  ThumbsUp,
} from "lucide-react";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { AttachFile } from "@/components/docs/attach-file";
import { useJsonStream } from "@/components/docs/use-json-stream";
import { Markdown } from "@/components/chat/markdown";
import { Button } from "@/components/ui/button";
import { Panel, ToolHeader } from "@/components/tools/tool-page";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";
import { toPayload } from "@/lib/documents/payload";
import { cn } from "@/lib/utils";

type Topic = { title: string; summary: string; subtopics: string[]; level: string; hours: number; youtube_query: string };
type LearnPath = {
  skill: string;
  overview: string;
  prerequisites: string[];
  total_weeks: number;
  topics: Topic[];
  books: { title: string; author: string; why: string }[];
  projects: { title: string; description: string }[];
};
type Practice = {
  questions: { level: "easy" | "medium" | "hard"; format: string; question: string; options: string[]; answer: string; hint: string; connects: string[] }[];
};
type Video = { id: string; title: string; channel: string; thumbnail: string; views: number; likes: number; url: string };

const POPULAR = ["Python", "Java", "JavaScript", "React", "MongoDB", "SQL", "Node.js", "Data Structures & Algorithms", "Machine Learning", "Docker", "Spring Boot", "Next.js"];
const LEVELS = ["Complete beginner", "Know the basics", "Intermediate", "Advanced"];

const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact" }).format(n);

function TopicVideos({ query }: { query: string }) {
  const [videos, setVideos] = useState<Video[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/learn/videos?q=${encodeURIComponent(query)}`)
      .then((r) => r.json())
      .then((d) => alive && setVideos(d.videos ?? []))
      .catch(() => alive && setVideos([]));
    return () => {
      alive = false;
    };
  }, [query]);

  const mostViewed = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=CAM%253D`;
  const relevant = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

  return (
    <div>
      {videos === null ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-maroon-900/[0.05]" />
          ))}
        </div>
      ) : videos.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {videos.map((v) => (
            <a
              key={v.id}
              href={v.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex gap-3 rounded-2xl border border-maroon-900/10 bg-white/80 p-2.5 transition hover:border-maroon-500/30 hover:shadow-soft"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnails */}
              <img src={v.thumbnail} alt="" className="h-16 w-28 shrink-0 rounded-xl object-cover" loading="lazy" />
              <span className="min-w-0">
                <span className="line-clamp-2 text-[12.5px] leading-snug font-semibold text-ink-900 group-hover:text-maroon-800">{v.title}</span>
                <span className="mt-1 block truncate text-[11px] text-ink-500">{v.channel}</span>
                <span className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-500">
                  <Eye className="size-3" /> {compact(v.views)} <ThumbsUp className="size-3" /> {compact(v.likes)}
                </span>
              </span>
            </a>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={mostViewed}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#c4302b] px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft transition hover:brightness-110"
        >
          <PlayCircle className="size-4" /> Most-viewed tutorials
        </a>
        <a
          href={relevant}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-maroon-900/12 bg-white/80 px-3.5 py-2 text-[12.5px] font-semibold text-ink-800 hover:bg-white"
        >
          <Link2 className="size-4" /> Most relevant on YouTube
        </a>
      </div>
    </div>
  );
}

const LEVEL_STYLE = {
  easy: "bg-emerald-50 text-emerald-800 border-emerald-600/20",
  medium: "bg-gold-300/25 text-ink-800 border-gold-500/30",
  hard: "bg-maroon-50 text-maroon-800 border-maroon-500/25",
} as const;

function PracticeQuestion({ q, n }: { q: Practice["questions"][number]; n: number }) {
  const [show, setShow] = useState(false);
  const [hint, setHint] = useState(false);
  return (
    <div className="rounded-2xl border border-maroon-900/10 bg-white/80 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-maroon-700 font-mono text-[11px] font-bold text-beige-50">{n}</span>
        <span className={cn("rounded-full border px-2 py-0.5 text-[10.5px] font-bold capitalize", LEVEL_STYLE[q.level] ?? LEVEL_STYLE.medium)}>{q.level}</span>
        <span className="text-[11px] font-semibold text-ink-400 uppercase">{q.format}</span>
        {q.connects?.length > 0 && <span className="text-[11px] text-ink-500">· connects: {q.connects.join(", ")}</span>}
      </div>
      <div className="mt-2.5 text-[14px] font-semibold text-ink-900 [&_.md]:text-[14px]">
        <Markdown content={q.question} />
      </div>
      {q.format === "mcq" && q.options?.length > 0 && (
        <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {q.options.map((o, i) => (
            <li key={i} className="rounded-xl border border-maroon-900/8 bg-beige-50 px-3 py-2 text-[13px] text-ink-700">
              <span className="mr-1.5 font-bold text-maroon-700">{String.fromCharCode(65 + i)}.</span>
              {o}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => setHint((h) => !h)} className="inline-flex items-center gap-1.5 rounded-lg border border-maroon-900/12 px-2.5 py-1 text-[12px] font-semibold text-ink-700 hover:bg-white">
          <Lightbulb className="size-3.5" /> {hint ? "Hide hint" : "Hint"}
        </button>
        <button onClick={() => setShow((s) => !s)} className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-700 px-2.5 py-1 text-[12px] font-semibold text-beige-50 hover:bg-maroon-800">
          <CheckCircle2 className="size-3.5" /> {show ? "Hide answer" : "Show answer"}
        </button>
      </div>
      {hint && <p className="mt-2 rounded-xl bg-gold-300/20 px-3 py-2 text-[12.5px] text-ink-700">💡 {q.hint}</p>}
      {show && (
        <div className="mt-2 rounded-xl border-l-4 border-emerald-600/60 bg-emerald-50/70 px-3.5 py-2.5 [&_.md]:text-[13px]">
          <Markdown content={q.answer} />
        </div>
      )}
    </div>
  );
}

export function LearnTool({ openId }: { openId?: string }) {
  const [skill, setSkill] = useState("");
  const [level, setLevel] = useState(LEVELS[0]);
  const upload = useDocumentUpload();
  const path = useJsonStream<LearnPath>("/api/ai/learn/path");
  const practiceReq = useJsonStream<Practice>("/api/ai/learn/practice");
  const [active, setActive] = useState(0);
  const [practice, setPractice] = useState<Record<number, Practice>>({});
  const [practiceFor, setPracticeFor] = useState<number | null>(null);
  const pendingPath = useRef(false);
  const busy = path.status === "streaming";

  const data = path.data;
  const topics = (data?.topics ?? []).filter((t): t is Topic => Boolean(t?.title));
  const activeTopic = topics[Math.min(active, Math.max(0, topics.length - 1))];

  const history = useResultHistory({
    tool: "learn",
    openId,
    onOpen: (conv) => {
      const json = conv.messages.find((m) => m.role === "assistant")?.content ?? "";
      const meta = conv.meta as { skill?: string; level?: string; practice?: Record<number, Practice> };
      pendingPath.current = false;
      setSkill(meta.skill ?? "");
      if (meta.level) setLevel(meta.level);
      setPractice(meta.practice ?? {});
      setActive(0);
      path.load(json);
    },
    onNew: () => {
      pendingPath.current = false;
      setPractice({});
      setActive(0);
      path.reset();
    },
  });
  const { save } = history;

  // Save the path when it finishes, and practice sets as they are generated.
  useEffect(() => {
    if (path.status !== "done" || !pendingPath.current || !path.text) return;
    pendingPath.current = false;
    save(`${data?.skill || skill} — learning path`, [{ role: "user", content: `Learn ${skill} (${level})` }, { role: "assistant", content: path.text }], { skill, level, practice: {} });
  }, [path.status, path.text, save, data?.skill, skill, level]);

  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- store each finished practice stream once */
  useEffect(() => {
    if (practiceReq.status !== "done" || practiceFor === null || !practiceReq.data?.questions?.length) return;
    const next = { ...practice, [practiceFor]: practiceReq.data as Practice };
    setPractice(next);
    setPracticeFor(null);
    save(`${data?.skill || skill} — learning path`, [{ role: "user", content: `Learn ${skill} (${level})` }, { role: "assistant", content: path.text }], { skill, level, practice: next }, true);
  }, [practiceReq.status]);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  function generate(value = skill) {
    const s = value.trim();
    if (!s) return;
    setSkill(s);
    setActive(0);
    setPractice({});
    pendingPath.current = true;
    path.start({ skill: s, level, document: upload.doc ? toPayload(upload.doc) : undefined });
  }

  function makePractice(index: number) {
    setPracticeFor(index);
    practiceReq.start({ skill: data?.skill || skill, topics: topics.map((t) => t.title), index });
  }

  const shownPractice = practiceFor === active ? (practiceReq.data as Practice | null) : practice[active];

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={Route}
        title="Learn Hub"
        subtitle="Any skill → topics, top videos, books & graded practice"
        actions={<HistoryButton onClick={history.openDrawer} />}
      />
      {history.drawer}

      <Panel className="mt-7">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generate();
          }}
          className="flex flex-col gap-3 lg:flex-row lg:items-center"
        >
          <input
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            placeholder="What do you want to learn? e.g. Python, MongoDB, React, DBMS…"
            className="h-13 min-w-0 flex-1 rounded-2xl border border-maroon-900/12 bg-white/85 px-5 text-[15px] outline-none focus:border-maroon-500/50 focus:shadow-[0_0_0_4px_rgb(176_42_62/0.08)]"
            maxLength={200}
            aria-label="Skill to learn"
          />
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="h-13 rounded-2xl border border-maroon-900/12 bg-white/85 px-4 text-[14px] font-semibold text-ink-800 outline-none"
            aria-label="Your current level"
          >
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          {busy ? (
            <Button type="button" size="lg" variant="secondary" onClick={path.stop}>
              <Square className="size-3.5 fill-current" /> Stop
            </Button>
          ) : (
            <Button type="submit" size="lg" disabled={!skill.trim() || Boolean(upload.loading)}>
              <Sparkles className="size-[18px]" /> Generate path
            </Button>
          )}
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <AttachFile upload={upload} label="Attach syllabus (optional)" disabled={busy} />
          <span className="mx-1 hidden h-5 w-px bg-maroon-900/10 sm:block" />
          {POPULAR.map((p) => (
            <button
              key={p}
              type="button"
              disabled={busy}
              onClick={() => generate(p)}
              className="rounded-full border border-maroon-900/10 bg-white/70 px-3 py-1 text-[12.5px] font-semibold text-ink-700 transition hover:border-maroon-500/40 hover:text-maroon-800 disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>
      </Panel>

      {path.notice && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
          <CircleAlert className="size-4" /> {path.notice.message}
        </p>
      )}

      {busy && !topics.length && (
        <Panel className="mt-6 flex flex-col items-center py-14 text-center">
          <Loader2 className="size-10 animate-spin text-maroon-600" />
          <p className="mt-4 font-display text-xl font-semibold text-maroon-900">Designing your learning path…</p>
        </Panel>
      )}

      {data && (data.overview || topics.length > 0) && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-6">
          <Panel>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-3xl">
                <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Learning path</p>
                <h2 className="mt-1 font-display text-3xl font-semibold text-maroon-900">{data.skill || skill}</h2>
                {data.overview && <p className="mt-2 text-[14.5px] leading-relaxed text-ink-700">{data.overview}</p>}
                {(data.prerequisites?.length ?? 0) > 0 && (
                  <p className="mt-2 text-[13px] text-ink-500">
                    <span className="font-semibold text-ink-700">Prerequisites:</span> {data.prerequisites!.join(" · ")}
                  </p>
                )}
              </div>
              <div className="flex gap-3">
                <div className="rounded-2xl bg-maroon-700 px-4 py-3 text-center text-beige-50">
                  <p className="font-display text-2xl font-semibold">{topics.length}</p>
                  <p className="text-[11px] font-semibold text-beige-200/80">topics</p>
                </div>
                {data.total_weeks ? (
                  <div className="rounded-2xl bg-gold-300/40 px-4 py-3 text-center text-maroon-900">
                    <p className="font-display text-2xl font-semibold">{data.total_weeks}</p>
                    <p className="text-[11px] font-semibold">weeks</p>
                  </div>
                ) : null}
              </div>
            </div>
          </Panel>

          <div className="grid items-start gap-6 xl:grid-cols-[360px_1fr]">
            <Panel className="p-3 sm:p-3 xl:sticky xl:top-6">
              <p className="px-3 pt-2 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">Topics in order</p>
              <ol className="scroll-thin max-h-[70vh] space-y-1 overflow-y-auto">
                {topics.map((t, i) => (
                  <li key={i}>
                    <button
                      onClick={() => setActive(i)}
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition",
                        i === active ? "bg-maroon-700 text-beige-50" : "hover:bg-maroon-900/[0.05]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-bold",
                          i === active ? "bg-gold-300 text-maroon-900" : practice[i] ? "bg-emerald-600 text-white" : "bg-maroon-900/8 text-maroon-800",
                        )}
                      >
                        {practice[i] && i !== active ? "✓" : i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className={cn("block text-[13.5px] font-semibold", i === active ? "text-beige-50" : "text-ink-900")}>{t.title}</span>
                        <span className={cn("block text-[11.5px]", i === active ? "text-beige-200/80" : "text-ink-500")}>
                          {t.level} · {t.hours} h
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
                {busy && (
                  <li className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-ink-500">
                    <Loader2 className="size-3.5 animate-spin" /> adding topics…
                  </li>
                )}
              </ol>
            </Panel>

            {activeTopic && (
              <div className="space-y-5">
                <Panel>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-ink-500">
                    <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-maroon-700">Topic {active + 1}</span>
                    <span className="rounded-full bg-white px-2.5 py-0.5">{activeTopic.level}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" /> ~{activeTopic.hours} hours
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-maroon-900">{activeTopic.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-ink-700">{activeTopic.summary}</p>
                  {activeTopic.subtopics?.length > 0 && (
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {activeTopic.subtopics.map((s, i) => (
                        <li key={i} className="flex items-start gap-2 rounded-xl bg-white/70 px-3 py-2 text-[13px] text-ink-800">
                          <ChevronDown className="mt-0.5 size-3.5 shrink-0 -rotate-90 text-maroon-500" /> {s}
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>

                <Panel>
                  <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                    <PlayCircle className="size-4 text-[#c4302b]" /> Top YouTube tutorials
                  </p>
                  {activeTopic.youtube_query && <TopicVideos key={activeTopic.youtube_query} query={activeTopic.youtube_query} />}
                </Panel>

                <Panel>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                      <Sparkles className="size-4 text-gold-500" /> Practice — 3 easy · 3 medium · 4 hard
                    </p>
                    {practiceFor === active && practiceReq.status === "streaming" ? (
                      <Button size="sm" variant="secondary" onClick={practiceReq.stop}>
                        <Square className="size-3 fill-current" /> Stop
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => makePractice(active)} disabled={busy || (practiceFor !== null && practiceReq.status === "streaming")}>
                        <Sparkles className="size-3.5" /> {practice[active] ? "New questions" : "Generate 10 questions"}
                      </Button>
                    )}
                  </div>
                  {practiceFor === active && practiceReq.notice && (
                    <p className="mt-3 text-[13px] font-medium text-maroon-700">{practiceReq.notice.message}</p>
                  )}
                  {shownPractice?.questions?.length ? (
                    <div className="mt-4 space-y-3">
                      {shownPractice.questions
                        .filter((q) => q?.question)
                        .map((q, i) => (
                          <PracticeQuestion key={`${active}-${i}`} q={q} n={i + 1} />
                        ))}
                    </div>
                  ) : practiceFor === active && practiceReq.status === "streaming" ? (
                    <p className="mt-4 flex items-center gap-2 text-[13px] text-ink-500">
                      <Loader2 className="size-4 animate-spin" /> Writing questions that connect this topic with earlier ones…
                    </p>
                  ) : (
                    <p className="mt-3 text-[13px] text-ink-500">Generate 10 practice questions for this topic. Hard questions combine it with the topics before it.</p>
                  )}
                  {active < topics.length - 1 && (
                    <button
                      onClick={() => setActive(active + 1)}
                      className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-maroon-700 hover:underline"
                    >
                      Next topic: {topics[active + 1].title} <ArrowRight className="size-4" />
                    </button>
                  )}
                </Panel>
              </div>
            )}
          </div>

          {((data.books?.length ?? 0) > 0 || (data.projects?.length ?? 0) > 0) && (
            <div className="grid gap-6 lg:grid-cols-2">
              {(data.books?.length ?? 0) > 0 && (
                <Panel>
                  <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                    <BookOpen className="size-4 text-maroon-600" /> Reference books
                  </p>
                  <ul className="space-y-3">
                    {data.books!.filter((b) => b?.title).map((b, i) => (
                      <li key={i} className="rounded-2xl bg-white/75 p-4">
                        <p className="font-semibold text-ink-900">{b.title}</p>
                        <p className="text-[12.5px] text-ink-500">{b.author}</p>
                        <p className="mt-1.5 text-[13px] text-ink-700">{b.why}</p>
                        <div className="mt-2 flex flex-wrap gap-3 text-[12px] font-semibold">
                          <Link href={`/library?q=${encodeURIComponent(b.title)}`} className="text-maroon-700 hover:underline">
                            Find in E-Library →
                          </Link>
                          <a
                            href={`https://www.google.com/search?tbm=bks&q=${encodeURIComponent(`${b.title} ${b.author}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-ink-600 hover:underline"
                          >
                            Google Books ↗
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
              {(data.projects?.length ?? 0) > 0 && (
                <Panel>
                  <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                    <FolderGit2 className="size-4 text-maroon-600" /> Portfolio projects
                  </p>
                  <ol className="space-y-3">
                    {data.projects!.filter((p) => p?.title).map((p, i) => (
                      <li key={i} className="flex gap-3 rounded-2xl bg-white/75 p-4">
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gold-300/50 font-mono text-[12px] font-bold text-maroon-900">{i + 1}</span>
                        <span>
                          <span className="block font-semibold text-ink-900">{p.title}</span>
                          <span className="mt-1 block text-[13px] text-ink-700">{p.description}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </Panel>
              )}
            </div>
          )}
        </motion.div>
      )}

      <AnimatePresence>
        {!data && !busy && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-10 text-center text-[14px] text-ink-500">
            Pick a popular skill above or type your own — your learning path appears here.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
