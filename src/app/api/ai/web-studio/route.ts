import { streamAI } from "@/lib/ai/stream";
import { WEB_STUDIO_SYSTEM } from "@/lib/ai/prompts";
import { guard, jsonError, parseConversation, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ messages: unknown }>(request);
  const messages = parseConversation(body?.messages, { maxChars: 10_000 });
  if (typeof messages === "string") return jsonError(messages);

  return streamAI({
    system: WEB_STUDIO_SYSTEM,
    messages,
    effort: "medium",
    maxTokens: 64_000, // full blueprints are long
    signal: request.signal,
  });
}
