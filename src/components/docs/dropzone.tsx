"use client";

import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CircleAlert,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileUp,
  Loader2,
  Presentation,
  TriangleAlert,
  X,
} from "lucide-react";
import { ACCEPTED_FILES, DocumentError, extractDocument } from "@/lib/documents/extract";
import type { ExtractedDocument } from "@/lib/documents/types";
import { cn, formatBytes } from "@/lib/utils";

export function useDocumentUpload() {
  const [doc, setDoc] = useState<ExtractedDocument | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (file: File) => {
    setError(null);
    setDoc(null);
    setLoading(file.name);
    try {
      setDoc(await extractDocument(file));
    } catch (err) {
      setError(err instanceof DocumentError ? err.message : "We couldn't read this file.");
    } finally {
      setLoading(null);
    }
  }, []);

  const clear = useCallback(() => {
    setDoc(null);
    setError(null);
  }, []);

  return { doc, loading, error, load, clear };
}

const FORMATS = ["PDF", "DOCX", "PPTX", "XLSX", "CSV", "TXT", "Images"];

function iconFor(name: string) {
  const e = name.toLowerCase().split(".").pop() ?? "";
  if (["xlsx", "xls", "xlsm", "ods", "csv", "tsv"].includes(e)) return FileSpreadsheet;
  if (["pptx", "odp"].includes(e)) return Presentation;
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(e)) return FileImage;
  return FileText;
}

export function Dropzone({
  upload,
  disabled,
}: {
  upload: ReturnType<typeof useDocumentUpload>;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { doc, loading, error, load, clear } = upload;

  const pick = (files: FileList | null) => {
    const file = files?.[0];
    if (file) load(file);
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_FILES}
        className="sr-only"
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
        tabIndex={-1}
        aria-hidden
      />
      <AnimatePresence mode="wait" initial={false}>
        {doc ? (
          <motion.div
            key="doc"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="relative overflow-hidden rounded-3xl border border-maroon-900/12 bg-white/85 p-4 shadow-soft"
          >
            <div className="flex items-center gap-4">
              {(() => {
                const Icon = iconFor(doc.name);
                return (
                  <motion.span
                    initial={{ rotate: -12, scale: 0.6 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 14 }}
                    className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-beige-50 shadow-[0_10px_24px_-10px_rgb(122_21_38/0.8)]"
                  >
                    <Icon className="size-6" />
                  </motion.span>
                );
              })()}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold text-ink-900" title={doc.name}>
                  {doc.name}
                </p>
                <p className="mt-0.5 text-[12.5px] text-ink-500">
                  {formatBytes(doc.size)} · {doc.stats}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-600" /> Ready
                </span>
              </div>
              <button
                onClick={clear}
                disabled={disabled}
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-ink-400 transition hover:bg-maroon-50 hover:text-maroon-700 disabled:opacity-40"
                aria-label="Remove document"
              >
                <X className="size-4" />
              </button>
            </div>
            {doc.truncatedNotice && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-gold-300/20 px-3 py-2 text-[12px] font-medium text-ink-700">
                <TriangleAlert className="mt-px size-3.5 shrink-0 text-gold-500" /> {doc.truncatedNotice}
              </p>
            )}
          </motion.div>
        ) : (
          <motion.button
            key="drop"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            disabled={disabled || Boolean(loading)}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files);
            }}
            className={cn(
              "group relative flex w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-all duration-300",
              dragging
                ? "scale-[1.01] border-maroon-500 bg-maroon-50/80"
                : "border-maroon-900/15 bg-white/60 hover:border-maroon-500/50 hover:bg-white/85",
            )}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{ background: "radial-gradient(400px circle at 50% 0%, rgb(176 42 62 / 0.10), transparent 70%)" }}
            />
            {loading ? (
              <>
                <Loader2 className="size-10 animate-spin text-maroon-600" />
                <p className="mt-4 text-[14.5px] font-semibold text-ink-900">Reading your document…</p>
                <p className="mt-1 max-w-xs truncate text-[12.5px] text-ink-500">{loading}</p>
              </>
            ) : (
              <>
                <motion.span
                  animate={{ y: dragging ? -6 : [0, -6, 0] }}
                  transition={dragging ? { duration: 0.2 } : { duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="relative grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-beige-50 shadow-glow"
                >
                  <FileUp className="size-7" />
                </motion.span>
                <p className="relative mt-5 text-[15px] font-semibold text-ink-900">
                  {dragging ? "Drop it right here" : "Drop your document here"}
                </p>
                <p className="relative mt-1 text-[13px] text-ink-500">
                  or <span className="font-semibold text-maroon-700 underline underline-offset-4">browse files</span> · up to 30 MB
                </p>
                <div className="relative mt-5 flex flex-wrap justify-center gap-1.5">
                  {FORMATS.map((f) => (
                    <span key={f} className="rounded-full border border-maroon-900/10 bg-white/80 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-ink-600">
                      {f}
                    </span>
                  ))}
                </div>
              </>
            )}
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800"
          >
            <CircleAlert className="mt-px size-4 shrink-0" /> {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
