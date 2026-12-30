"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, CircleAlert, Copy, Download, FileText, Printer, RotateCcw, Sparkles, Square, Target } from "lucide-react";
import { Dropzone, useDocumentUpload } from "@/components/docs/dropzone";
import { useStreamRequest } from "@/components/docs/use-stream-request";
import { Markdown } from "@/components/chat/markdown";
import { Button } from "@/components/ui/button";
import { ChoiceGrid, Panel, StepLabel, ToolHeader } from "@/components/tools/tool-page";
import { SUMMARY_LENGTHS, type SummaryLength } from "@/lib/ai/catalog";
import { toPayload } from "@/lib/documents/payload";
import { downloadText } from "@/lib/utils";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";

function SkeletonPreview() {
  return (
    <div className="flex h-full min-h-[420px] flex-col items-center justify-center px-6 py-14 text-center">
      <div className="w-full max-w-md space-y-3" aria-hidden>
        {[92, 70, 84, 56, 76].map((w, i) => (
          <motion.div
            key={i}
            className="h-3 rounded-full bg-gradient-to-r from-maroon-900/[0.07] via-maroon-900/[0.12] to-maroon-900/[0.07]"
            style={{ width: `${w}%` }}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.18 }}
          />
        ))}
      </div>
      <p className="mt-10 font-display text-2xl font-semibold text-maroon-900">Your summary appears here</p>
      <p className="mt-2 max-w-sm text-[14px] text-ink-500">
        Upload lecture notes, a textbook chapter, a research paper, slides or a spreadsheet — and get the key points in seconds.
      </p>
    </div>
  );
}

export function SummarizerTool({ openId }: { openId?: string }) {
  const upload = useDocumentUpload();
  const req = useStreamRequest("/api/ai/summarize");
  const [length, setLength] = useState<SummaryLength>("standard");
  const [focus, setFocus] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedDocName, setSavedDocName] = useState<string | null>(null);
  const pending = useRef<{ docName: string; length: SummaryLength; focus: string } | null>(null);
  const busy = req.status === "streaming";
  const docName = upload.doc?.name ?? savedDocName ?? "Document";
  const baseName = docName.replace(/\.[^.]+$/, "");

  const history = useResultHistory({
    tool: "summarizer",
    openId,
    onOpen: (conv) => {
      const answer = conv.messages.find((m) => m.role === "assistant")?.content ?? "";
      const meta = conv.meta as { docName?: string; length?: SummaryLength };
      pending.current = null;
      upload.clear();
      setSavedDocName(meta.docName ?? conv.title);
      if (meta.length && meta.length in SUMMARY_LENGTHS) setLength(meta.length);
      req.load(answer);
    },
    onNew: () => {
      pending.current = null;
      upload.clear();
      setSavedDocName(null);
      req.reset();
    },
  });

  // Save each finished summary to history.
  const { save } = history;
  useEffect(() => {
    if (req.status !== "done" || !pending.current || !req.text) return;
    const p = pending.current;
    pending.current = null;
    save(
      `${p.docName} — ${SUMMARY_LENGTHS[p.length].label} summary`,
      [
        { role: "user", content: `Summarize ${p.docName} (${SUMMARY_LENGTHS[p.length].label})${p.focus ? ` — focus: ${p.focus}` : ""}` },
        { role: "assistant", content: req.text },
      ],
      { docName: p.docName, length: p.length, focus: p.focus },
    );
  }, [req.status, req.text, save]);

  function summarize() {
    if (!upload.doc) return;
    setSavedDocName(null);
    pending.current = { docName: upload.doc.name, length, focus };
    req.start({ document: toPayload(upload.doc), length, focus });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(req.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={FileText}
        title="Document Summarizer"
        subtitle="Any document → the main points and highlights"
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
            <StepLabel n={2}>Summary length</StepLabel>
            <ChoiceGrid
              layoutId="summary-length"
              value={length}
              onChange={setLength}
              disabled={busy}
              options={(Object.keys(SUMMARY_LENGTHS) as SummaryLength[]).map((k) => ({
                value: k,
                label: SUMMARY_LENGTHS[k].label,
                hint: SUMMARY_LENGTHS[k].hint,
              }))}
            />
            <label className="mt-4 block">
              <span className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-600">
                <Target className="size-3.5" /> Focus on (optional)
              </span>
              <input
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                maxLength={60000}
                disabled={busy}
                placeholder="e.g. formulas and definitions for my exam"
                className="h-11 w-full rounded-2xl border border-maroon-900/12 bg-white/80 px-4 text-[14px] outline-none transition placeholder:text-ink-400 focus:border-maroon-500/50 focus:shadow-[0_0_0_4px_rgb(176_42_62/0.08)]"
              />
            </label>
          </Panel>
          {busy ? (
            <Button size="lg" variant="secondary" className="w-full" onClick={req.stop}>
              <Square className="size-3.5 fill-current" /> Stop
            </Button>
          ) : (
            <Button size="lg" className="w-full" disabled={!upload.doc || Boolean(upload.loading)} onClick={summarize}>
              <Sparkles className="size-[18px]" /> {req.text ? "Summarize again" : "Summarize document"}
            </Button>
          )}
        </div>

        <Panel className="min-h-[480px] p-0 sm:p-0">
          <AnimatePresence mode="wait" initial={false}>
            {req.status === "idle" ? (
              <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <SkeletonPreview />
              </motion.div>
            ) : (
              <motion.div key="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-maroon-900/8 px-5 py-4 sm:px-7">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
                      {SUMMARY_LENGTHS[length].label} summary
                    </p>
                    <p className="truncate font-display text-lg font-semibold text-maroon-900">{docName}</p>
                  </div>
                  {req.status !== "streaming" && req.text && (
                    <div className="no-print flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={copy}>
                        {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                        {copied ? "Copied" : "Copy"}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => downloadText(`${baseName}-summary.md`, req.text, "text/markdown")}>
                        <Download className="size-4" /> .md
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => window.print()}>
                        <Printer className="size-4" /> Print
                      </Button>
                    </div>
                  )}
                </div>
                <div className="px-5 py-6 sm:px-8 sm:py-7">
                  {req.text ? (
                    <div className="relative">
                      <Markdown content={req.text} />
                      {busy && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-caret rounded-sm bg-maroon-500" />}
                    </div>
                  ) : busy ? (
                    <div className="flex flex-col items-center py-16 text-center">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="size-14 rounded-full border-4 border-maroon-900/10 border-t-maroon-600"
                      />
                      <p className="mt-6 font-display text-xl font-semibold text-maroon-900">Reading every page…</p>
                      <p className="mt-1 text-[13.5px] text-ink-500">Extracting the ideas that matter most.</p>
                    </div>
                  ) : null}
                  {req.notice && (
                    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">
                      <CircleAlert className="size-4 shrink-0" />
                      <span className="flex-1">{req.notice.message}</span>
                      {upload.doc && (
                        <button onClick={summarize} className="inline-flex items-center gap-1 font-bold hover:underline">
                          <RotateCcw className="size-3.5" /> Retry
                        </button>
                      )}
                    </div>
                  )}
                  {req.status === "stopped" && <p className="mt-3 text-[12.5px] text-ink-400 italic">Stopped.</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>
      </div>
    </div>
  );
}
