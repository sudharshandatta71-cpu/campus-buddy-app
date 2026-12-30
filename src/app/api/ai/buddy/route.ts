import { streamAI } from "@/lib/ai/stream";
import { BUDDY_SYSTEM } from "@/lib/ai/prompts";
import { guard, jsonError, parseConversation, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 120;

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ messages: unknown }>(request);
  const messages = parseConversation(body?.messages, { maxChars: 60_000 });
  if (typeof messages === "string") return jsonError(messages);

  return streamAI({ system: BUDDY_SYSTEM, messages, effort: "low", maxTokens: 4_000, signal: request.signal });
}
