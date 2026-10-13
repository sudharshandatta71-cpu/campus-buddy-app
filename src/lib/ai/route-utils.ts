import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { getApiUserId } from "@/lib/auth";
import { aiProvider } from "@/lib/ai/stream";
import type { WireMessage } from "@/lib/ai/protocol";
import { documentBlocks } from "@/lib/documents/server";

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** Returns the signed-in user's id, or an error Response to return as-is. */
export async function guard(): Promise<string | Response> {
  const userId = await getApiUserId();
  if (!userId) return jsonError("Please sign in to continue.", 401);
  if (!aiProvider()) return jsonError("The AI service isn't configured yet (add GEMINI_API_KEY or ANTHROPIC_API_KEY).", 503);
  return userId;
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

const MAX_TURNS = 40;
const MAX_ASSISTANT_CHARS = 200_000;
const MAX_ATTACHMENTS = 3;

/**
 * Validates a client-held conversation. History is text-only and append-only,
 * so every request shares a stable, cacheable prefix with the previous one.
 */
export function parseConversation(
  raw: unknown,
  { maxChars, formatUser }: { maxChars: number; formatUser?: (message: WireMessage) => string },
): Anthropic.Beta.BetaMessageParam[] | string {
  if (!Array.isArray(raw) || raw.length === 0) return "Send a message to get started.";

  const messages = raw.slice(-MAX_TURNS) as WireMessage[];
  for (const m of messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") {
      return "Malformed conversation.";
    }
    if (m.role === "user" && m.content.length > maxChars) {
      return `Your message is too long (max ${maxChars.toLocaleString()} characters).`;
    }
    if (m.content.length > MAX_ASSISTANT_CHARS) return "This conversation is too long. Start a new chat.";
  }

  const trimmed = messages.filter((m) => m.content.trim().length > 0);
  while (trimmed.length && trimmed[0].role !== "user") trimmed.shift();
  if (!trimmed.length || trimmed[trimmed.length - 1].role !== "user") return "The last message must come from you.";

  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of trimmed) {
    const text = m.role === "user" && formatUser ? formatUser(m) : m.content;
    const files = m.role === "user" && Array.isArray(m.attachments) ? m.attachments.slice(0, MAX_ATTACHMENTS) : [];
    if (!files.length) {
      out.push({ role: m.role, content: text });
      continue;
    }
    const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
    for (const file of files) {
      const converted = documentBlocks(file);
      if (typeof converted === "string") return `${file?.name ?? "Attachment"}: ${converted}`;
      blocks.push(...converted);
    }
    blocks.push({ type: "text", text: `${text}\n\n(Attached: ${files.map((f) => f.name).join(", ")})` });
    out.push({ role: "user", content: blocks });
  }
  return out;
}

/** Reads a string field from an untrusted body, trimmed and length-limited. */
export function field(body: Record<string, unknown> | null | undefined, key: string, max = 2000) {
  const v = body?.[key];
  return typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "";
}

type StructuredOptions = {
  system: string;
  schema: Record<string, unknown>;
  effort: "low" | "medium" | "high";
  maxTokens: number;
  /** Builds the instruction text from the request body, or returns an error message. */
  build: (body: Record<string, unknown>) => string | { error: string };
  /** How many attached documents/images to accept (default 3). */
  maxDocs?: number;
};

/**
 * Shared handler for tools that return structured JSON (Learn Hub, Career Mentor, Schedule,
 * Resume, Interview…). Accepts optional attached documents as `document` or `documents`.
 */
export async function structuredRoute(request: Request, opts: StructuredOptions) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = (await readJson<Record<string, unknown>>(request)) ?? {};
  const built = opts.build(body);
  if (typeof built !== "string") return jsonError(built.error);

  const max = opts.maxDocs ?? 3;
  const docs = [
    ...(body.document ? [body.document] : []),
    ...(Array.isArray(body.documents) ? body.documents : []),
  ].slice(0, max);
  const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const doc of docs) {
    const converted = documentBlocks(doc);
    if (typeof converted === "string") return jsonError(converted);
    blocks.push(...converted);
  }

  const { streamAI } = await import("@/lib/ai/stream");
  return streamAI({
    system: opts.system,
    messages: [{ role: "user", content: [...blocks, { type: "text", text: built }] }],
    effort: opts.effort,
    maxTokens: opts.maxTokens,
    jsonSchema: opts.schema,
    signal: request.signal,
  });
}
