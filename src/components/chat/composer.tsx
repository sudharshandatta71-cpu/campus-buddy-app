"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, FileText, Loader2, Mic, Paperclip, Square, X } from "lucide-react";
import { ACCEPTED_FILES, DocumentError, extractDocument } from "@/lib/documents/extract";
import { toPayload } from "@/lib/documents/payload";
import type { DocPayload } from "@/lib/documents/types";
import { useSpeechRecognition } from "@/components/chat/use-speech";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

function Equalizer() {
  return (
    <span className="flex h-4 items-center gap-[3px]" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-current"
          animate={{ height: ["30%", "100%", "45%", "85%", "30%"] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

export function Composer({
  onSend,
  onStop,
  streaming,
  placeholder,
  mode = "text",
  voice = true,
  maxChars = 60000,
  accessory,
}: {
  onSend: (text: string, attachments?: DocPayload[]) => void;
  onStop: () => void;
  streaming: boolean;
  placeholder: string;
  mode?: "text" | "code";
  voice?: boolean;
  maxChars?: number;
  accessory?: ReactNode;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const baseRef = useRef("");
  const toast = useToast();

  const speech = useSpeechRecognition({
    onTranscript: (t) => setValue(baseRef.current ? `${baseRef.current} ${t}` : t),
    onError: (message) => toast({ kind: "error", title: "Voice input", description: message }),
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, mode === "code" ? 380 : 220)}px`;
  }, [value, mode]);

  const tooLong = value.length > maxChars;
  const [files, setFiles] = useState<{ payload: DocPayload; stats: string }[]>([]);
  const [reading, setReading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  async function attach(list: FileList | null) {
    const picked = Array.from(list ?? []).slice(0, 3 - files.length);
    if (!picked.length) return;
    setReading((n) => n + picked.length);
    for (const file of picked) {
      try {
        const doc = await extractDocument(file);
        setFiles((all) => [...all, { payload: toPayload(doc), stats: doc.stats }]);
        if (doc.truncatedNotice) toast({ kind: "info", title: file.name, description: doc.truncatedNotice });
      } catch (err) {
        toast({ kind: "error", title: `Couldn't attach ${file.name}`, description: err instanceof DocumentError ? err.message : "Unsupported file." });
      } finally {
        setReading((n) => n - 1);
      }
    }
  }

  const canSend = (value.trim().length > 0 || files.length > 0) && !tooLong && !streaming && reading === 0;

  function submit() {
    if (!canSend) return;
    if (speech.listening) speech.stop();
    onSend(value.trim(), files.length ? files.map((f) => f.payload) : undefined);
    setValue("");
    setFiles([]);
  }

  function toggleVoice() {
    if (speech.listening) {
      speech.stop();
      return;
    }
    baseRef.current = value.trim();
    speech.start();
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <motion.div
        layout
        className={cn(
          "relative rounded-[26px] border bg-white/90 shadow-lift backdrop-blur-xl transition-[border-color,box-shadow] duration-300",
          speech.listening
            ? "border-maroon-500/60 shadow-[0_0_0_4px_rgb(176_42_62/0.12),0_24px_48px_-12px_rgb(67_10_20/0.25)]"
            : "border-maroon-900/12 focus-within:border-maroon-500/50 focus-within:shadow-[0_0_0_4px_rgb(176_42_62/0.08),0_24px_48px_-12px_rgb(67_10_20/0.22)]",
        )}
      >
        <AnimatePresence>
          {speech.listening && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-2.5 overflow-hidden rounded-t-[25px] border-b border-maroon-900/8 bg-gradient-to-r from-maroon-50 to-beige-50 px-5 py-2 text-[12.5px] font-semibold text-maroon-700"
            >
              <Equalizer />
              Listening… speak your question, then tap the mic to finish.
            </motion.div>
          )}
        </AnimatePresence>

        {(files.length > 0 || reading > 0) && (
          <div className="flex flex-wrap gap-2 px-4 pt-3">
            {files.map((f, i) => (
              <span
                key={f.payload.name + i}
                className="inline-flex max-w-[260px] items-center gap-2 rounded-xl border border-maroon-900/12 bg-maroon-50/70 py-1.5 pr-1.5 pl-2.5 text-[12px]"
              >
                <FileText className="size-3.5 shrink-0 text-maroon-600" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink-900">{f.payload.name}</span>
                  <span className="block truncate text-[10.5px] text-ink-500">{f.stats}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}
                  className="rounded-lg p-1 text-ink-400 hover:bg-white hover:text-maroon-700"
                  aria-label={`Remove ${f.payload.name}`}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            {reading > 0 && (
              <span className="inline-flex items-center gap-2 rounded-xl border border-dashed border-maroon-900/20 px-2.5 py-1.5 text-[12px] text-ink-500">
                <Loader2 className="size-3.5 animate-spin" /> Reading file…
              </span>
            )}
          </div>
        )}
        <textarea
          ref={ref}
          value={value}
          rows={1}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          spellCheck={mode === "text"}
          aria-label={placeholder}
          className={cn(
            "scroll-thin block w-full resize-none bg-transparent px-5 pt-4 pb-2 text-ink-900 outline-none placeholder:text-ink-400",
            mode === "code" ? "min-h-[120px] font-mono text-[13px] leading-relaxed" : "min-h-[56px] text-[15px] leading-relaxed",
          )}
        />

        <div className="flex items-center justify-between gap-3 px-3 pb-3">
          <div className="flex min-w-0 items-center gap-2 pl-1">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPTED_FILES}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                attach(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={streaming || files.length >= 3}
              title="Attach a file (PDF, Word, PowerPoint, Excel, text, image)"
              aria-label="Attach a file"
              className="grid size-10 cursor-pointer place-items-center rounded-full text-ink-500 transition hover:bg-maroon-900/6 hover:text-maroon-700 disabled:opacity-40"
            >
              <Paperclip className="size-[19px]" />
            </button>
            {accessory}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {value.length > maxChars * 0.8 && (
              <span className={cn("font-mono text-[11px]", tooLong ? "font-bold text-maroon-600" : "text-ink-400")}>
                {value.length.toLocaleString()}/{maxChars.toLocaleString()}
              </span>
            )}
            {voice && speech.supported && (
              <button
                type="button"
                onClick={toggleVoice}
                disabled={streaming}
                aria-pressed={speech.listening}
                aria-label={speech.listening ? "Stop voice input" : "Ask by voice"}
                title={speech.listening ? "Stop listening" : "Ask by voice"}
                className={cn(
                  "relative grid size-10 cursor-pointer place-items-center rounded-full transition-all duration-300 disabled:opacity-40",
                  speech.listening
                    ? "bg-maroon-600 text-white shadow-[0_8px_20px_-6px_rgb(147_28_48/0.8)]"
                    : "text-ink-500 hover:bg-maroon-900/6 hover:text-maroon-700",
                )}
              >
                {speech.listening && (
                  <>
                    <span className="absolute inset-0 animate-pulse-ring rounded-full bg-maroon-500/40" />
                    <span className="absolute inset-0 animate-pulse-ring rounded-full bg-maroon-500/30 [animation-delay:0.5s]" />
                  </>
                )}
                <span className="relative">{speech.listening ? <Equalizer /> : <Mic className="size-[19px]" />}</span>
              </button>
            )}
            {streaming ? (
              <motion.button
                type="button"
                onClick={onStop}
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                aria-label="Stop generating"
                title="Stop generating"
                className="grid size-10 cursor-pointer place-items-center rounded-full bg-ink-900 text-white shadow-lg transition hover:bg-maroon-900"
              >
                <Square className="size-3.5 fill-current" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                onClick={submit}
                disabled={!canSend}
                whileTap={{ scale: 0.9 }}
                aria-label="Send"
                title="Send (Enter)"
                className={cn(
                  "grid size-10 cursor-pointer place-items-center rounded-full transition-all duration-300",
                  canSend
                    ? "bg-gradient-to-br from-maroon-500 to-maroon-800 text-white shadow-[0_8px_20px_-6px_rgb(122_21_38/0.8)] hover:brightness-110"
                    : "bg-maroon-900/8 text-ink-400",
                )}
              >
                <ArrowUp className="size-[19px]" strokeWidth={2.5} />
              </motion.button>
            )}
          </div>
        </div>
      </motion.div>
      <p className="mt-2 px-4 text-center text-[11px] text-ink-400">
        Campus Buddy can make mistakes — double-check important facts.
        {voice && !speech.supported && " Voice input works in Chrome, Edge and Safari."}
      </p>
    </div>
  );
}
