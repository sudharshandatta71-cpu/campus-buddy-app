"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, SquarePen, Trash2, type LucideIcon } from "lucide-react";
import { Composer } from "@/components/chat/composer";
import { Message, type MessageOptions } from "@/components/chat/message";
import { useConversation } from "@/components/chat/use-conversation";
import { Aurora } from "@/components/fx/aurora";
import { HistoryButton, HistoryDrawer } from "@/components/history/history-panel";
import type { ToolSlug } from "@/lib/history";
import type { DocPayload } from "@/lib/documents/types";
import { cn } from "@/lib/utils";

export type Suggestion = { icon?: LucideIcon; label: string; prompt: string };

export function Workspace({
  tool,
  openId,
  endpoint,
  storageKey,
  title,
  subtitle,
  icon: Icon,
  emptyTitle,
  emptySubtitle,
  suggestions,
  placeholder,
  composerMode = "text",
  voice = true,
  maxChars,
  getMeta,
  accessory,
  messageOptions,
  initialPrompt,
  onInitialPromptConsumed,
  className,
  headerExtra,
}: {
  tool: ToolSlug;
  /** Conversation to open on load (from ?c= in the URL). */
  openId?: string;
  endpoint: string;
  storageKey: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  emptyTitle: string;
  emptySubtitle: string;
  suggestions: Suggestion[];
  placeholder: string;
  composerMode?: "text" | "code";
  voice?: boolean;
  maxChars?: number;
  getMeta?: () => Record<string, string> | undefined;
  accessory?: ReactNode;
  messageOptions: MessageOptions;
  initialPrompt?: string;
  onInitialPromptConsumed?: () => void;
  className?: string;
  headerExtra?: ReactNode;
}) {
  const { messages, conversationId, streaming, hydrated, send, regenerate, editMessage, deleteMessage, deleteChat, stop, reset, open } = useConversation({
    endpoint,
    storageKey,
    tool,
  });
  const router = useRouter();
  const [historyOpen, setHistoryOpen] = useState(false);
  const openedRef = useRef<string | null>(null);

  // Open a conversation chosen in global search (?c=<id>), then tidy the URL.
  useEffect(() => {
    if (!openId || !hydrated || openedRef.current === openId) return;
    openedRef.current = openId;
    open(openId).then(() => router.replace(`/${tool}`));
  }, [openId, hydrated, open, router, tool]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const [showJump, setShowJump] = useState(false);
  const consumed = useRef(false);

  const sendWithMeta = useCallback(
    (text: string, attachments?: DocPayload[]) => send(text, getMeta?.(), attachments),
    [send, getMeta],
  );

  useEffect(() => {
    if (!initialPrompt || consumed.current) return;
    consumed.current = true;
    // Let the restored conversation (if any) land first.
    const t = setTimeout(() => {
      sendWithMeta(initialPrompt);
      onInitialPromptConsumed?.();
    }, 60);
    return () => clearTimeout(t);
  }, [initialPrompt, sendWithMeta, onInitialPromptConsumed]);

  // Follow the stream unless the reader has scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTo({ top: el.scrollHeight, behavior: streaming ? "auto" : "smooth" });
  }, [messages, streaming]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = distance < 120;
    setShowJump(distance > 400);
  }

  function jump() {
    stickToBottom.current = true;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  const empty = messages.length === 0;

  return (
    <div className={cn("relative flex flex-col", className)}>
      {/* Header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-maroon-900/8 bg-beige-100/70 px-4 py-3.5 backdrop-blur-xl sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-beige-50 shadow-[0_8px_20px_-8px_rgb(122_21_38/0.8)]">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl leading-tight font-semibold text-maroon-900">{title}</h1>
            <p className="truncate text-[12.5px] text-ink-500">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {headerExtra}
          <HistoryButton onClick={() => setHistoryOpen(true)} />
          <AnimatePresence>
            {!empty && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-2"
              >
                <button
                  onClick={() => {
                    if (window.confirm("Delete this entire chat?")) void deleteChat();
                  }}
                  title="Delete entire chat"
                  aria-label="Delete entire chat"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-maroon-900/12 bg-white/70 px-3 text-[13px] font-semibold text-maroon-700 shadow-soft transition hover:bg-maroon-50"
                >
                  <Trash2 className="size-4" /> <span className="hidden sm:inline">Delete chat</span>
                </button>
                <button
                  onClick={reset}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-maroon-900/12 bg-white/70 px-3 text-[13px] font-semibold text-maroon-800 shadow-soft transition hover:bg-white"
                >
                  <SquarePen className="size-4" /> New chat
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Conversation */}
      <div ref={scrollRef} onScroll={onScroll} className="scroll-thin relative flex-1 overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          {!hydrated ? null : empty ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              className="relative flex min-h-full flex-col items-center justify-center px-4 py-12 text-center"
            >
              <Aurora tone="beige" className="opacity-70" />
              <motion.div
                initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 16 }}
                className="relative"
              >
                <span className="absolute inset-0 animate-pulse-ring rounded-[28px] bg-maroon-400/25" />
                <span className="relative grid size-20 place-items-center rounded-[28px] bg-gradient-to-br from-maroon-500 via-maroon-700 to-maroon-900 text-beige-50 shadow-glow">
                  <Icon className="size-9" />
                </span>
              </motion.div>
              <motion.h2
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
                className="relative mt-7 font-display text-3xl font-semibold tracking-tight text-maroon-900 sm:text-4xl"
              >
                {emptyTitle}
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="relative mt-2 max-w-lg text-[15px] text-ink-500"
              >
                {emptySubtitle}
              </motion.p>
              <div className="relative mt-9 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                {suggestions.map((s, i) => {
                  const SIcon = s.icon;
                  return (
                    <motion.button
                      key={s.label}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.28 + i * 0.06 }}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => sendWithMeta(s.prompt)}
                      className="group flex cursor-pointer items-start gap-3 rounded-2xl border border-maroon-900/10 bg-white/75 p-4 text-left shadow-soft backdrop-blur transition-colors hover:border-maroon-500/30 hover:bg-white"
                    >
                      {SIcon && (
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-maroon-50 text-maroon-700 transition-colors group-hover:bg-maroon-700 group-hover:text-beige-50">
                          <SIcon className="size-[18px]" />
                        </span>
                      )}
                      <span>
                        <span className="block text-[13.5px] font-semibold text-ink-900">{s.label}</span>
                        <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-ink-500">{s.prompt}</span>
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="thread"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6"
            >
              {messages.map((m, i) => (
                <Message
                  key={m.id}
                  message={m}
                  isLast={i === messages.length - 1}
                  options={messageOptions}
                  onRegenerate={regenerate}
                  onContinue={() => sendWithMeta("Continue exactly where you stopped.")}
                  onEdit={editMessage}
                  onDelete={deleteMessage}
                  disabled={streaming}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showJump && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={jump}
            className="absolute bottom-40 left-1/2 z-20 grid size-10 -translate-x-1/2 cursor-pointer place-items-center rounded-full border border-maroon-900/10 bg-white text-maroon-800 shadow-lift"
            aria-label="Jump to latest"
          >
            <ArrowDown className="size-4" />
          </motion.button>
        )}
      </AnimatePresence>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        tool={tool}
        currentId={conversationId}
        onNew={reset}
        onSelect={(it) => {
          if (it.tool === tool) open(it.id);
          else router.push(`/${it.tool}?c=${it.id}`);
        }}
      />

      {/* Composer */}
      <div className="relative z-10 bg-gradient-to-t from-beige-100 via-beige-100/95 to-transparent px-3 pt-2 pb-3 sm:px-6 sm:pb-4">
        <Composer
          onSend={sendWithMeta}
          onStop={stop}
          streaming={streaming}
          placeholder={placeholder}
          mode={composerMode}
          voice={voice}
          maxChars={maxChars}
          accessory={accessory}
        />
      </div>
    </div>
  );
}
