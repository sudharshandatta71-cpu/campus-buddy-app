import { streamAI } from "@/lib/ai/stream";
import { EDU_CHAT_SYSTEM } from "@/lib/ai/prompts";
import { guard, jsonError, parseConversation, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 120;

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ messages: unknown }>(request);
  const messages = parseConversation(body?.messages, { maxChars: 60_000 });
  if (typeof messages === "string") return jsonError(messages);

  return streamAI({
    system: EDU_CHAT_SYSTEM,
    messages,
    effort: "low", // fast, direct answers
    maxTokens: 12_000,
    signal: request.signal,
  });
}
