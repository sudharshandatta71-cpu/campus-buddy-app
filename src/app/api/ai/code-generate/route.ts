import { streamAI } from "@/lib/ai/stream";
import { CODE_GEN_SYSTEM } from "@/lib/ai/prompts";
import { LANGUAGES } from "@/lib/ai/catalog";
import { guard, jsonError, parseConversation, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 300;

const isLanguage = (value: unknown): value is string =>
  typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ messages: unknown }>(request);
  let badLanguage = false;
  const messages = parseConversation(body?.messages, {
    maxChars: 20_000,
    // The language travels with each turn, so switching it mid-conversation
    // never rewrites earlier history.
    formatUser: (m) => {
      const language = m.meta?.language;
      if (!isLanguage(language)) badLanguage = true;
      return `Target language: ${language}\n\n${m.content}`;
    },
  });
  if (typeof messages === "string") return jsonError(messages);
  if (badLanguage) return jsonError("Please choose a supported programming language.");

  return streamAI({
    system: CODE_GEN_SYSTEM,
    messages,
    effort: "high", // correctness matters most here
    maxTokens: 48_000,
    signal: request.signal,
  });
}
