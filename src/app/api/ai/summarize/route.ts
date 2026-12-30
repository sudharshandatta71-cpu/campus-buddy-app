import { streamAI } from "@/lib/ai/stream";
import { SUMMARIZE_SYSTEM, SUMMARY_LENGTH } from "@/lib/ai/prompts";
import { SUMMARY_LENGTHS, type SummaryLength } from "@/lib/ai/catalog";
import { documentBlocks } from "@/lib/documents/server";
import { guard, jsonError, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ document: unknown; length: unknown; focus?: unknown }>(request);
  const blocks = documentBlocks(body?.document);
  if (typeof blocks === "string") return jsonError(blocks);

  const length: SummaryLength =
    typeof body?.length === "string" && body.length in SUMMARY_LENGTHS ? (body.length as SummaryLength) : "standard";
  const focus = typeof body?.focus === "string" ? body.focus.trim().slice(0, 60_000) : "";

  const instruction = [
    "Summarize the document above.",
    `Length — ${SUMMARY_LENGTH[length]}`,
    focus ? `The student wants particular attention on: ${focus}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return streamAI({
    system: SUMMARIZE_SYSTEM,
    messages: [{ role: "user", content: [...blocks, { type: "text", text: instruction }] }],
    effort: "medium",
    maxTokens: 16_000,
    signal: request.signal,
  });
}
