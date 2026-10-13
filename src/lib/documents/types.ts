export const MAX_DOC_CHARS = 400_000; // ≈ 100k tokens of text
// Scanned PDFs / images are sent as base64; keeps requests under Vercel's 4.5 MB body limit.
export const MAX_BINARY_BYTES = 3_200_000;
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024; // files are parsed in the browser

export type ImageMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export type DocPayload =
  | { kind: "text"; name: string; text: string; detail?: string }
  | { kind: "pdf"; name: string; base64: string; detail?: string }
  | { kind: "image"; name: string; base64: string; mediaType: ImageMediaType; detail?: string };

export type ExtractedDocument = DocPayload & {
  size: number;
  /** Human-readable facts, e.g. "12 pages · 4,312 words". */
  stats: string;
  /** Set when the text had to be shortened to fit. */
  truncatedNotice?: string;
};
