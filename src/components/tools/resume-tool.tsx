"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  FileDown,
  FileText,
  FileUser,
  Loader2,
  PencilLine,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { AttachFile } from "@/components/docs/attach-file";
import { useJsonStream } from "@/components/docs/use-json-stream";
import { Button } from "@/components/ui/button";
import { ChoiceGrid, Panel, ToolHeader } from "@/components/tools/tool-page";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";
import { useToast } from "@/components/ui/toast";
import { toPayload } from "@/lib/documents/payload";
import { exportResumeDocx, exportResumePdf } from "@/lib/resume/export";
import { TEMPLATES, contactLine, normaliseResume, type Resume, type ResumeTemplate } from "@/lib/resume/types";
import { cn } from "@/lib/utils";

type Answers = Record<string, string>;

const QUESTIONS: { key: string; section: string; question: string; help: string; placeholder: string; rows?: number; required?: boolean }[] = [
  { key: "fullName", section: "About you", question: "What's your full name?", help: "Exactly as you want it on the resume.", placeholder: "Ravi Kumar", rows: 1, required: true },
  { key: "targetRole", section: "About you", question: "Which role are you applying for?", help: "Job title and the kind of companies you're targeting.", placeholder: "Software Development Engineer (SDE-1) at product MNCs", rows: 2 },
  { key: "contact", section: "About you", question: "Your email and phone number?", help: "Use a professional email.", placeholder: "ravi.kumar@gmail.com, +91 98765 43210", rows: 2 },
  { key: "location", section: "About you", question: "Where are you located?", help: "City and state — or say if you're open to relocate.", placeholder: "Hyderabad, Telangana (open to relocate)", rows: 1 },
  { key: "links", section: "About you", question: "Your online profiles?", help: "LinkedIn, GitHub, portfolio, LeetCode — one per line.", placeholder: "linkedin.com/in/ravikumar\ngithub.com/ravikumar\nleetcode.com/ravikumar", rows: 3 },
  { key: "education", section: "Education", question: "Tell me about your degree.", help: "Degree, branch, college, years and CGPA.", placeholder: "B.Tech in Computer Science, JNTU Hyderabad, 2022–2026, CGPA 8.7/10", rows: 3 },
  { key: "schooling", section: "Education", question: "Class 12 and Class 10 details? (optional)", help: "Board, school, year and percentage — skip if you prefer.", placeholder: "Class 12 — TSBIE, Sri Chaitanya, 2022, 96.4%\nClass 10 — CBSE, DPS, 2020, 9.8 CGPA", rows: 3 },
  { key: "technicalSkills", section: "Skills", question: "What are your technical skills?", help: "Languages, frameworks, databases, tools, core CS subjects.", placeholder: "Java, Python, C++, JavaScript, React, Node.js, Spring Boot, MySQL, MongoDB, Git, Docker, AWS, DSA, OOP, DBMS, OS", rows: 3 },
  { key: "softSkills", section: "Skills", question: "Soft skills and languages you speak?", help: "Only what you can back up in an interview.", placeholder: "Team leadership, public speaking, problem solving · English, Hindi, Telugu", rows: 2 },
  { key: "projects", section: "Projects", question: "Describe your best projects.", help: "For each: name, tech used, what you built, the result, and a link if any.", placeholder: "1. CampusConnect — React, Node, MongoDB — a college event platform used by 1,200 students; built auth, event RSVP and notifications. github.com/...\n2. ...", rows: 6 },
  { key: "experience", section: "Experience", question: "Any internships or work experience?", help: "Company, role, dates and what you did — or write 'None'.", placeholder: "Software Engineering Intern, Infosys, May–Jul 2025 — built REST APIs in Spring Boot, reduced report generation time by 40%.", rows: 5 },
  { key: "certifications", section: "Achievements", question: "Certifications you've earned?", help: "Name, issuer and year.", placeholder: "AWS Certified Cloud Practitioner — Amazon, 2025\nMeta Front-End Developer — Coursera, 2024", rows: 3 },
  { key: "achievements", section: "Achievements", question: "Achievements and awards?", help: "Hackathons, ranks, scholarships, competitive programming ratings.", placeholder: "Winner, Smart India Hackathon 2024 · LeetCode Knight (1950) · Merit scholarship", rows: 3 },
  { key: "activities", section: "Beyond academics", question: "Leadership, clubs or volunteering?", help: "Positions of responsibility and what you achieved.", placeholder: "Technical Lead, Google Developer Student Club — organised 8 workshops for 400+ students", rows: 3 },
  { key: "highlight", section: "Final touch", question: "Anything else recruiters should know?", help: "What makes you stand out, or anything to emphasise.", placeholder: "Strong in backend and system design; looking for roles with high ownership.", rows: 3 },
];

function PreviewSection({ title, template, children }: { title: string; template: ResumeTemplate; children: React.ReactNode }) {
  const t = TEMPLATES[template];
  return (
    <section className="mt-3.5">
      <h3
        className={cn("pb-0.5 text-[11px] font-bold", template === "minimal" ? "tracking-wide" : "tracking-[0.12em] uppercase")}
        style={{ color: t.heading, borderBottom: `${template === "modern" ? 2 : 1}px solid ${t.accent}` }}
      >
        {title}
      </h3>
      <div className="mt-1.5 space-y-1.5">{children}</div>
    </section>
  );
}

function PreviewRow({ left, right }: { left: string; right?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="text-[11px] font-bold text-[#222]">{left}</p>
      {right && <p className="shrink-0 text-[10px] text-[#666]">{right}</p>}
    </div>
  );
}

function PreviewBullets({ items }: { items: string[] }) {
  return (
    <ul className="ml-3.5 list-disc space-y-0.5 text-[10.3px] leading-snug text-[#333] marker:text-[#888]">
      {items.map((b, i) => (
        <li key={i}>{b}</li>
      ))}
    </ul>
  );
}

function ResumePreview({ r, template }: { r: Resume; template: ResumeTemplate }) {
  const t = TEMPLATES[template];
  const center = template === "classic";
  const Section = PreviewSection;
  const Row = PreviewRow;
  const Bullets = PreviewBullets;

  return (
    <div className="mx-auto aspect-[1/1.414] w-full max-w-[640px] overflow-hidden bg-white px-[6%] py-[5%] shadow-lift" style={{ fontFamily: template === "classic" ? "Georgia, serif" : "Arial, sans-serif" }}>
      <div className={center ? "text-center" : ""}>
        <h2 className="text-[22px] leading-tight font-bold" style={{ color: template === "modern" ? t.accent : "#141414" }}>
          {r.name || "Your Name"}
        </h2>
        {r.title && <p className="text-[11.5px] text-[#555]">{r.title}</p>}
        <p className="mt-1 text-[9.6px] text-[#444]">
          {[...contactLine(r), ...r.links.map((l) => l.label || l.url)].join("  |  ")}
        </p>
      </div>
      {r.summary && (
        <Section template={template} title="Summary">
          <p className="text-[10.3px] leading-snug text-[#333]">{r.summary}</p>
        </Section>
      )}
      {r.education.length > 0 && (
        <Section template={template} title="Education">
          {r.education.map((e, i) => (
            <div key={i}>
              <Row left={`${e.degree}${e.institution ? ` — ${e.institution}` : ""}`} right={e.dates} />
              <p className="text-[10px] text-[#555]">{[e.location, e.score].filter(Boolean).join("  ·  ")}</p>
            </div>
          ))}
        </Section>
      )}
      {r.skills.length > 0 && (
        <Section template={template} title="Skills">
          {r.skills.map((s, i) => (
            <p key={i} className="text-[10.3px] text-[#333]">
              <span className="font-bold">{s.group}: </span>
              {s.items.join(", ")}
            </p>
          ))}
        </Section>
      )}
      {r.experience.length > 0 && (
        <Section template={template} title="Experience">
          {r.experience.map((e, i) => (
            <div key={i}>
              <Row left={`${e.role}${e.organization ? ` — ${e.organization}` : ""}`} right={e.dates} />
              <Bullets items={e.bullets ?? []} />
            </div>
          ))}
        </Section>
      )}
      {r.projects.length > 0 && (
        <Section template={template} title="Projects">
          {r.projects.map((p, i) => (
            <div key={i}>
              <Row left={`${p.name}${p.tech ? ` | ${p.tech}` : ""}`} />
              <Bullets items={p.bullets ?? []} />
            </div>
          ))}
        </Section>
      )}
      {r.certifications.length > 0 && (
        <Section template={template} title="Certifications">
          <Bullets items={r.certifications.map((c) => [c.name, c.issuer, c.date].filter(Boolean).join(" — "))} />
        </Section>
      )}
      {r.achievements.length > 0 && (
        <Section template={template} title="Achievements">
          <Bullets items={r.achievements} />
        </Section>
      )}
      {r.activities.length > 0 && (
        <Section template={template} title="Leadership & Activities">
          <Bullets items={r.activities} />
        </Section>
      )}
    </div>
  );
}

export function ResumeTool({ openId }: { openId?: string }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"questions" | "result">("questions");
  const [template, setTemplate] = useState<ResumeTemplate>("modern");
  const [changes, setChanges] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);
  const upload = useDocumentUpload();
  const parse = useJsonStream<Answers>("/api/ai/resume/parse");
  const build = useJsonStream<Resume>("/api/ai/resume/build");
  const pending = useRef(false);
  const toast = useToast();
  const q = QUESTIONS[step];
  const answered = QUESTIONS.filter((x) => answers[x.key]?.trim()).length;
  const resume = useMemo(() => normaliseResume(build.data as Partial<Resume> | null), [build.data]);
  const building = build.status === "streaming";

  const history = useResultHistory({
    tool: "resume",
    openId,
    onOpen: (conv) => {
      const meta = conv.meta as { answers?: Answers; template?: ResumeTemplate };
      pending.current = false;
      setAnswers(meta.answers ?? {});
      if (meta.template) setTemplate(meta.template);
      build.load(conv.messages.find((m) => m.role === "assistant")?.content ?? "");
      setPhase("result");
    },
    onNew: () => {
      pending.current = false;
      setAnswers({});
      setStep(0);
      setPhase("questions");
      build.reset();
    },
  });
  const { save } = history;

  // Fill answers from an uploaded resume.
  useEffect(() => {
    if (parse.status !== "done" || !parse.data) return;
    const filled = Object.fromEntries(Object.entries(parse.data).filter(([, v]) => typeof v === "string" && v.trim())) as Answers;
    if (filled.email || filled.phone) filled.contact = [filled.email, filled.phone].filter(Boolean).join(", ");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- merge the parsed resume into the form once
    setAnswers((a) => ({ ...filled, ...Object.fromEntries(Object.entries(a).filter(([, v]) => v?.trim())) }));
    toast({ kind: "success", title: "Resume imported", description: "Review each answer, then generate your new resume." });
  }, [parse.status, parse.data, toast]);

  useEffect(() => {
    if (build.status !== "done" || !pending.current || !build.text) return;
    pending.current = false;
    save(`Resume — ${answers.fullName || "untitled"}${answers.targetRole ? ` (${answers.targetRole.slice(0, 40)})` : ""}`, [
      { role: "user", content: `Resume for ${answers.fullName}` },
      { role: "assistant", content: build.text },
    ], { answers, template });
  }, [build.status, build.text, save, answers, template]);

  function generate(refine = false) {
    if (!answers.fullName?.trim()) {
      setStep(0);
      toast({ kind: "error", title: "Your name is required" });
      return;
    }
    pending.current = true;
    setPhase("result");
    build.start({
      answers,
      document: upload.doc ? toPayload(upload.doc) : undefined,
      ...(refine ? { previous: build.text, changes } : {}),
    });
    if (refine) setChanges("");
  }

  async function download(kind: "pdf" | "docx") {
    setExporting(kind);
    try {
      if (kind === "pdf") await exportResumePdf(resume, template);
      else await exportResumeDocx(resume, template);
    } catch (err) {
      console.error(err);
      toast({ kind: "error", title: "Export failed", description: "Please try again." });
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={FileUser}
        title="Resume Builder"
        subtitle="15 quick questions → a recruiter-ready resume (PDF & DOCX)"
        actions={<HistoryButton onClick={history.openDrawer} />}
      />
      {history.drawer}

      <AnimatePresence mode="wait" initial={false}>
        {phase === "questions" ? (
          <motion.div key="q" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mx-auto mt-7 max-w-3xl space-y-5">
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-[13.5px] text-ink-700">
                  <Upload className="size-4 text-maroon-600" /> Have an old resume? Import it to pre-fill every answer.
                </p>
                <div className="flex items-center gap-2">
                  <AttachFile upload={upload} label="Choose resume" disabled={parse.status === "streaming"} />
                  {upload.doc && (
                    <Button size="sm" loading={parse.status === "streaming"} onClick={() => parse.start({ document: toPayload(upload.doc!) })}>
                      {parse.status !== "streaming" && <Sparkles className="size-3.5" />} Import
                    </Button>
                  )}
                </div>
              </div>
              {parse.notice && <p className="mt-2 text-[12.5px] font-medium text-maroon-700">{parse.notice.message}</p>}
            </Panel>

            <Panel className="relative overflow-hidden">
              <div className="mb-5">
                <div className="flex items-center justify-between text-[12px] font-semibold text-ink-500">
                  <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 text-maroon-700">{q.section}</span>
                  <span>
                    Question {step + 1} of {QUESTIONS.length} · {answered} answered
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-maroon-900/8">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-maroon-500 to-gold-400" animate={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }} />
                </div>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={q.key} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
                  <h2 className="font-display text-2xl font-semibold text-maroon-900">
                    {q.question}
                    {q.required && <span className="text-maroon-500"> *</span>}
                  </h2>
                  <p className="mt-1 text-[13.5px] text-ink-500">{q.help}</p>
                  <textarea
                    autoFocus
                    value={answers[q.key] ?? ""}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey || (q.rows === 1 && !e.shiftKey))) {
                        e.preventDefault();
                        if (step < QUESTIONS.length - 1) setStep(step + 1);
                      }
                    }}
                    rows={q.rows ?? 4}
                    placeholder={q.placeholder}
                    maxLength={60000}
                    className="mt-4 w-full resize-y rounded-2xl border border-maroon-900/12 bg-white/90 px-4 py-3 text-[14.5px] leading-relaxed outline-none placeholder:text-ink-400 focus:border-maroon-500/50 focus:shadow-[0_0_0_4px_rgb(176_42_62/0.08)]"
                  />
                </motion.div>
              </AnimatePresence>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
                  <ArrowLeft className="size-4" /> Back
                </Button>
                <div className="flex flex-wrap gap-1">
                  {QUESTIONS.map((x, i) => (
                    <button
                      key={x.key}
                      onClick={() => setStep(i)}
                      aria-label={`Go to question ${i + 1}`}
                      className={cn(
                        "size-2.5 rounded-full transition",
                        i === step ? "w-6 bg-maroon-600" : answers[x.key]?.trim() ? "bg-maroon-400" : "bg-maroon-900/15",
                      )}
                    />
                  ))}
                </div>
                {step < QUESTIONS.length - 1 ? (
                  <Button onClick={() => setStep(step + 1)} shimmer={false}>
                    {answers[q.key]?.trim() ? "Next" : "Skip"} <ArrowRight className="size-4" />
                  </Button>
                ) : (
                  <Button onClick={() => generate()}>
                    <Sparkles className="size-4" /> Generate resume
                  </Button>
                )}
              </div>
            </Panel>
            {step < QUESTIONS.length - 1 && answered >= 6 && (
              <p className="text-center text-[13px] text-ink-500">
                Enough to go?{" "}
                <button onClick={() => generate()} className="font-bold text-maroon-700 hover:underline">
                  Generate now
                </button>{" "}
                — you can refine it later.
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div key="r" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-7 grid items-start gap-6 xl:grid-cols-[380px_1fr]">
            <div className="space-y-5 xl:sticky xl:top-6">
              <Panel>
                <p className="mb-3 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">Template</p>
                <ChoiceGrid
                  layoutId="resume-template"
                  columns={3}
                  value={template}
                  onChange={setTemplate}
                  options={(Object.keys(TEMPLATES) as ResumeTemplate[]).map((k) => ({ value: k, label: TEMPLATES[k].label, hint: TEMPLATES[k].hint }))}
                />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button onClick={() => download("pdf")} disabled={building || !resume.name} loading={exporting === "pdf"}>
                    {exporting !== "pdf" && <FileDown className="size-4" />} PDF
                  </Button>
                  <Button variant="secondary" onClick={() => download("docx")} disabled={building || !resume.name} loading={exporting === "docx"}>
                    {exporting !== "docx" && <FileText className="size-4" />} DOCX
                  </Button>
                </div>
              </Panel>
              <Panel>
                <p className="mb-2 flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-ink-600 uppercase">
                  <Wand2 className="size-4 text-maroon-600" /> Improve with AI
                </p>
                <textarea
                  value={changes}
                  onChange={(e) => setChanges(e.target.value)}
                  rows={3}
                  maxLength={60000}
                  placeholder="e.g. Make it more backend-focused · shorten the summary · add my GATE score 650"
                  className="w-full resize-none rounded-2xl border border-maroon-900/12 bg-white/85 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-maroon-500/50"
                />
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => generate(true)} disabled={!changes.trim() || building}>
                    <Sparkles className="size-3.5" /> Apply
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPhase("questions")}>
                    <PencilLine className="size-3.5" /> Edit answers
                  </Button>
                </div>
              </Panel>
              {build.notice && (
                <p className="flex items-center gap-2 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
                  <CircleAlert className="size-4" /> {build.notice.message}
                </p>
              )}
            </div>
            <div className="relative rounded-[28px] bg-maroon-900/[0.04] p-4 sm:p-8">
              {building && (
                <span className="absolute top-4 right-4 z-10 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-maroon-700 shadow-soft">
                  <Loader2 className="size-3.5 animate-spin" /> Writing your resume…
                </span>
              )}
              <ResumePreview r={resume} template={template} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
