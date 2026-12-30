import { streamAI } from "@/lib/ai/stream";
import { RESEARCH_SYSTEM } from "@/lib/ai/prompts";
import { encodeSources } from "@/lib/ai/protocol";
import { guard, jsonError, parseConversation, readJson } from "@/lib/ai/route-utils";
import { gatherSources, sourcesContext } from "@/lib/research/sources";

export const maxDuration = 300;

type Body = { messages: { role: string; content: string }[] };

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<Body>(request);
  const messages = parseConversation(body?.messages, { maxChars: 60_000 });
  if (typeof messages === "string") return jsonError(messages);

  // Search with the latest question (plus the previous one, so follow-ups keep their context).
  const userTurns = (body?.messages ?? []).filter((m) => m.role === "user").map((m) => m.content);
  const latest = userTurns.at(-1) ?? "";
  const query = latest.length < 40 && userTurns.length > 1 ? `${userTurns.at(-2)} ${latest}` : latest;
  const sources = await gatherSources(query);

  const last = messages[messages.length - 1];
  const sourcesNote = sources.length
    ? `SOURCES (gathered live for this question):\n\n${sourcesContext(sources)}`
    : "SOURCES: none could be retrieved for this question — answer from established academic knowledge and say so.";
  const lastBlocks = typeof last.content === "string" ? [{ type: "text" as const, text: last.content }] : last.content;
  messages[messages.length - 1] = {
    role: "user",
    content: [...lastBlocks, { type: "text", text: `\n\n${sourcesNote}` }],
  };

  return streamAI({
    system: RESEARCH_SYSTEM,
    messages,
    effort: "high",
    maxTokens: 16_000,
    prefix: encodeSources(sources),
    signal: request.signal,
  });
}
