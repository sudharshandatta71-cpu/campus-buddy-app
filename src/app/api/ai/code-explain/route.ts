import { streamAI } from "@/lib/ai/stream";
import { CODE_EXPLAIN_SYSTEM } from "@/lib/ai/prompts";
import { guard, jsonError, parseConversation, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ messages: unknown }>(request);
  const messages = parseConversation(body?.messages, { maxChars: 60_000 });
  if (typeof messages === "string") return jsonError(messages);

  return streamAI({
    system: CODE_EXPLAIN_SYSTEM,
    messages,
    effort: "medium",
    maxTokens: 32_000,
    signal: request.signal,
  });
}
