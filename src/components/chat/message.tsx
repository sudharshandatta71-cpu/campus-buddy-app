"use client";

import { memo, useState } from "react";
import { motion } from "motion/react";
import { BookOpen, Check, CircleAlert, Copy, Download, FileText, Info, Pencil, RotateCcw, ShieldAlert, StepForward, Trash2, X } from "lucide-react";
import type { StreamSource } from "@/lib/ai/protocol";
import { LogoMark } from "@/components/brand/logo";
import { Markdown } from "@/components/chat/markdown";
import type { ChatMessage } from "@/components/chat/use-conversation";
import { cn, downloadText } from "@/lib/utils";

function ThinkingDots({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="size-2 rounded-full bg-gradient-to-br from-maroon-400 to-maroon-700"
            animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </span>
      <span className="relative overflow-hidden text-[13px] font-medium text-ink-500">
        {label}
        <span className="absolute inset-y-0 left-0 w-1/2 animate-shimmer bg-gradient-to-r from-transparent via-beige-50/90 to-transparent" />
      </span>
    </div>
  );
}

function ActionButton({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-ink-500 transition hover:bg-maroon-900/6 hover:text-maroon-800"
    >
      {children}
    </button>
  );
}

function SourcesStrip({ sources }: { sources: StreamSource[] }) {
  return (
    <div className="mb-4">
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">
        <BookOpen className="size-3.5" /> {sources.length} sources
      </p>
      <div className="scroll-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        {sources.map((s) => (
          <a
            key={s.n}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group w-56 shrink-0 rounded-2xl border border-maroon-900/10 bg-white/80 p-3 shadow-soft transition hover:-translate-y-0.5 hover:border-maroon-500/30 hover:shadow-lift"
          >
            <span className="flex items-center gap-1.5 text-[10.5px] font-semibold text-ink-500">
              <span className="grid size-5 shrink-0 place-items-center rounded-md bg-maroon-700 text-[10px] font-bold text-beige-50">{s.n}</span>
              <span className="truncate">{s.site}</span>
              {s.year && <span className="shrink-0">· {s.year}</span>}
            </span>
            <span className="mt-1.5 line-clamp-2 block text-[12.5px] leading-snug font-semibold text-ink-900 group-hover:text-maroon-800">
              {s.title}
            </span>
            <span className="mt-1 block truncate text-[10.5px] text-ink-400">
              {s.kind === "paper" ? "Peer-reviewed" : s.kind === "preprint" ? "Preprint" : "Encyclopedia"}
              {s.citations ? ` · ${s.citations.toLocaleString()} citations` : ""}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

/** Turns [3] style citations into links to the matching source. */
function linkCitations(text: string, sources?: StreamSource[]) {
  if (!sources?.length) return text;
  const byN = new Map(sources.map((s) => [s.n, s.url]));
  return text.replace(/\[(\d{1,2})\](?!\()/g, (m, n) => (byN.has(Number(n)) ? `[[${n}]](${byN.get(Number(n))})` : m));
}

export type MessageOptions = {
  thinkingLabel?: string;
  inlineMath?: boolean;
  allowCodeDownload?: boolean;
  downloadName?: string;
  userVariant?: "text" | "code";
};

export const Message = memo(function Message({
  message,
  isLast,
  options,
  onRegenerate,
  onContinue,
  onEdit,
  onDelete,
  disabled,
}: {
  message: ChatMessage;
  isLast: boolean;
  options: MessageOptions;
  onRegenerate: () => void;
  onContinue: () => void;
  onEdit?: (id: string, content: string, rerun?: boolean) => void;
  onDelete?: (id: string) => void;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (message.role === "user") {
    const isCode = options.userVariant === "code";
    const long = message.content.length > 900 || message.content.split("\n").length > 18;
    return (
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        className="group flex flex-col items-end gap-1.5"
      >
        {message.attachments?.map((a, i) => (
          <span
            key={a.name + i}
            className="inline-flex max-w-[80%] items-center gap-2 rounded-xl border border-maroon-900/12 bg-white/80 px-3 py-2 text-[12.5px] font-semibold text-ink-800 shadow-soft"
          >
            <FileText className="size-4 shrink-0 text-maroon-600" />
            <span className="truncate">{a.name}</span>
          </span>
        ))}
        {message.meta?.language && (
          <span className="rounded-full border border-maroon-900/10 bg-white/70 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-maroon-700">
            {message.meta.language}
          </span>
        )}
        {editing ? (
          <div className="w-full max-w-[88%] rounded-[22px] border border-maroon-500/35 bg-white p-3 shadow-soft">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={Math.min(12, Math.max(3, draft.split("\n").length + 1))}
              autoFocus
              className={cn(
                "scroll-thin w-full resize-y rounded-xl border border-maroon-900/12 bg-beige-50/60 p-3 text-ink-900 outline-none focus:border-maroon-500/50",
                isCode ? "font-mono text-[12.5px]" : "text-[14.5px]",
              )}
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-maroon-900/12 bg-white px-3 py-1.5 text-[12px] font-semibold text-ink-600 hover:bg-maroon-900/5"
              >
                <X className="size-3.5" /> Cancel
              </button>
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  onEdit?.(message.id, draft, true);
                  setEditing(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-gradient-to-br from-maroon-500 to-maroon-800 px-3.5 py-1.5 text-[12px] font-bold text-white disabled:opacity-40"
              >
                <Check className="size-3.5" /> Save &amp; resend
              </button>
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "relative max-w-[88%] overflow-hidden rounded-[22px] rounded-br-md px-4.5 py-3 text-white shadow-[0_10px_28px_-12px_rgb(122_21_38/0.7)]",
              "bg-[linear-gradient(135deg,var(--color-maroon-500),var(--color-maroon-700)_60%,var(--color-maroon-800))]",
            )}
          >
            <div
              className={cn(
                "whitespace-pre-wrap",
                isCode ? "font-mono text-[12.5px] leading-relaxed" : "text-[15px] leading-relaxed",
                long && !expanded && "max-h-72 overflow-hidden [mask-image:linear-gradient(black_70%,transparent)]",
              )}
            >
              {message.content}
            </div>
            {long && (
              <button
                onClick={() => setExpanded((e) => !e)}
                className="mt-1.5 text-[12px] font-bold text-gold-300 underline-offset-2 hover:underline"
              >
                {expanded ? "Show less" : "Show all"}
              </button>
            )}
          </div>
        )}
        {!editing && !disabled && (onEdit || onDelete) && (
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100">
            {onEdit && (
              <ActionButton
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
                label="Edit message"
              >
                <Pencil className="size-3.5" /> Edit
              </ActionButton>
            )}
            {onDelete && (
              <ActionButton onClick={() => onDelete(message.id)} label="Delete message">
                <Trash2 className="size-3.5" /> Delete
              </ActionButton>
            )}
          </div>
        )}
      </motion.div>
    );
  }

  const streaming = message.status === "streaming";
  const notice = message.notice;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="group flex gap-3 sm:gap-4"
    >
      <div className="relative mt-0.5 shrink-0">
        <LogoMark className="size-8 sm:size-9" />
        {streaming && <span className="absolute -inset-1 animate-pulse-ring rounded-2xl border-2 border-maroon-400/50" />}
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        {message.sources && message.sources.length > 0 && <SourcesStrip sources={message.sources} />}
        {message.content ? (
          <div className="relative">
            <Markdown
              content={linkCitations(message.content, message.sources)}
              inlineMath={options.inlineMath}
              allowDownload={options.allowCodeDownload && !streaming}
            />
            {streaming && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-caret rounded-sm bg-maroon-500" />}
          </div>
        ) : streaming ? (
          <ThinkingDots label={options.thinkingLabel ?? "Thinking"} />
        ) : null}

        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border px-4 py-3 text-[13px] font-medium",
              notice.kind === "error" && "border-maroon-500/25 bg-maroon-50 text-maroon-800",
              notice.kind === "refusal" && "border-gold-500/40 bg-gold-300/20 text-ink-800",
              notice.kind === "truncated" && "border-maroon-900/10 bg-white/70 text-ink-700",
            )}
          >
            {notice.kind === "error" ? (
              <CircleAlert className="size-4 shrink-0" />
            ) : notice.kind === "refusal" ? (
              <ShieldAlert className="size-4 shrink-0" />
            ) : (
              <Info className="size-4 shrink-0" />
            )}
            <span className="flex-1">{notice.message}</span>
            {isLast && notice.kind === "error" && (
              <button onClick={onRegenerate} className="inline-flex items-center gap-1 font-bold text-maroon-700 hover:underline">
                <RotateCcw className="size-3.5" /> Retry
              </button>
            )}
            {isLast && notice.kind === "truncated" && (
              <button onClick={onContinue} className="inline-flex items-center gap-1 font-bold text-maroon-700 hover:underline">
                <StepForward className="size-3.5" /> Continue
              </button>
            )}
          </motion.div>
        )}

        {message.status === "stopped" && (
          <p className="mt-2 text-[12px] font-medium text-ink-400 italic">Generation stopped.</p>
        )}

        {!streaming && message.content && (
          <div
            className={cn(
              "mt-2 -ml-2 flex items-center gap-0.5 transition-opacity duration-300",
              isLast ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
            )}
          >
            <ActionButton onClick={copy} label="Copy answer">
              {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </ActionButton>
            {options.downloadName && (
              <ActionButton onClick={() => downloadText(options.downloadName!, message.content, "text/markdown")} label="Download as Markdown">
                <Download className="size-3.5" /> Download
              </ActionButton>
            )}
            {isLast && (
              <ActionButton onClick={onRegenerate} label="Regenerate answer">
                <RotateCcw className="size-3.5" /> Regenerate
              </ActionButton>
            )}
            {!disabled && onDelete && (
              <ActionButton onClick={() => onDelete(message.id)} label="Delete message">
                <Trash2 className="size-3.5" /> Delete
              </ActionButton>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
});
