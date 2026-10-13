"use client";

import { useRef } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { ACCEPTED_FILES } from "@/lib/documents/extract";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { cn } from "@/lib/utils";

/** Compact "Attach file" control: a button, then a chip for the attached document. */
export function AttachFile({
  upload,
  label = "Attach a file",
  disabled,
  className,
}: {
  upload: ReturnType<typeof useDocumentUpload>;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const { doc, loading, error, load, clear } = upload;

  return (
    <div className={cn("min-w-0", className)}>
      <input
        ref={ref}
        type="file"
        accept={ACCEPTED_FILES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) load(f);
          e.target.value = "";
        }}
      />
      {doc ? (
        <span className="inline-flex max-w-full items-center gap-2 rounded-xl border border-maroon-900/12 bg-maroon-50/80 py-1.5 pr-1.5 pl-2.5 text-[12.5px]">
          <FileText className="size-4 shrink-0 text-maroon-600" />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink-900">{doc.name}</span>
            <span className="block truncate text-[11px] text-ink-500">{doc.stats}</span>
          </span>
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            className="rounded-lg p-1 text-ink-400 hover:bg-white hover:text-maroon-700"
            aria-label={`Remove ${doc.name}`}
          >
            <X className="size-3.5" />
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          disabled={disabled || Boolean(loading)}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-maroon-900/25 bg-white/60 px-3.5 text-[13px] font-semibold text-maroon-800 transition hover:border-maroon-500/50 hover:bg-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
          {loading ? "Reading file…" : label}
        </button>
      )}
      {error && <p className="mt-1.5 text-[12px] font-medium text-maroon-600">{error}</p>}
    </div>
  );
}
