/**
 * The AI routes stream plain UTF-8 text. Out-of-band notices are appended after
 * this record-separator sentinel so the client can render them distinctly.
 */
export const STREAM_NOTICE = "\u001e";

export type StreamNotice = "error" | "refusal" | "truncated";

export function encodeNotice(kind: StreamNotice, message: string) {
  return `${STREAM_NOTICE}${JSON.stringify({ kind, message })}`;
}

/** Sources (for cited answers) are sent first, wrapped in this group-separator sentinel. */
export const STREAM_SOURCES = "";

export type StreamSource = {
  n: number;
  title: string;
  url: string;
  site: string;
  kind: string;
  year?: number;
  authors?: string;
  citations?: number;
};

export function encodeSources(sources: StreamSource[]) {
  const slim = sources.map(({ n, title, url, site, kind, year, authors, citations }) => ({ n, title, url, site, kind, year, authors, citations }));
  return `${STREAM_SOURCES}${JSON.stringify(slim)}${STREAM_SOURCES}`;
}

export function splitStream(raw: string): {
  text: string;
  notice?: { kind: StreamNotice; message: string };
  sources?: StreamSource[];
} {
  let sources: StreamSource[] | undefined;
  if (raw.startsWith(STREAM_SOURCES)) {
    const end = raw.indexOf(STREAM_SOURCES, 1);
    if (end === -1) return { text: "" }; // sources still arriving
    try {
      sources = JSON.parse(raw.slice(1, end));
    } catch {
      sources = undefined;
    }
    raw = raw.slice(end + 1);
  }
  const idx = raw.indexOf(STREAM_NOTICE);
  if (idx === -1) return { text: raw, sources };
  const text = raw.slice(0, idx);
  try {
    return { text, notice: JSON.parse(raw.slice(idx + 1)), sources };
  } catch {
    return { text, sources }; // notice still arriving
  }
}

export type ChatRole = "user" | "assistant";
import type { DocPayload } from "@/lib/documents/types";

export type WireMessage = {
  role: ChatRole;
  content: string;
  meta?: Record<string, string>;
  /** Files the user attached to this message (already extracted in the browser). */
  attachments?: DocPayload[];
};
