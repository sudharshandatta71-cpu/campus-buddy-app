import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { MAX_BINARY_BYTES, MAX_DOC_CHARS, type DocPayload } from "@/lib/documents/types";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/** Validates an uploaded document payload and converts it to Claude content blocks. */
export function documentBlocks(raw: unknown): Anthropic.Beta.BetaContentBlockParam[] | string {
  const doc = raw as DocPayload | null;
  if (!doc || typeof doc !== "object" || typeof doc.name !== "string") return "Please upload a document first.";
  const title = doc.name.slice(0, 200);

  if (doc.kind === "text") {
    if (typeof doc.text !== "string" || !doc.text.trim()) return "This document doesn't contain any readable text.";
    if (doc.text.length > MAX_DOC_CHARS + 1000) return "This document is too large to process.";
    return [
      {
        type: "document",
        title,
        ...(doc.detail ? { context: doc.detail.slice(0, 300) } : {}),
        source: { type: "text", media_type: "text/plain", data: doc.text },
      },
    ];
  }

  if (doc.kind === "pdf" || doc.kind === "image") {
    if (typeof doc.base64 !== "string" || !BASE64_RE.test(doc.base64)) return "The uploaded file is corrupted.";
    if ((doc.base64.length * 3) / 4 > MAX_BINARY_BYTES) return "This file is too large to process. Try a smaller file.";
    if (doc.kind === "pdf") {
      return [
        { type: "document", title, source: { type: "base64", media_type: "application/pdf", data: doc.base64 } },
      ];
    }
    if (!IMAGE_TYPES.includes(doc.mediaType)) return "Unsupported image format.";
    return [{ type: "image", source: { type: "base64", media_type: doc.mediaType, data: doc.base64 } }];
  }

  return "Unsupported document.";
}
