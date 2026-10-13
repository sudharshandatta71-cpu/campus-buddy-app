import "server-only";
import { isClaudeConfigured, streamClaude, type StreamOptions } from "@/lib/ai/claude";
import { isGeminiConfigured, streamGemini } from "@/lib/ai/gemini";

/** AI_PROVIDER=gemini|claude picks explicitly; otherwise Gemini is used when its key is set. */
export function aiProvider(): "gemini" | "claude" | null {
  const wanted = process.env.AI_PROVIDER?.toLowerCase();
  if (wanted === "claude" && isClaudeConfigured()) return "claude";
  if (wanted === "gemini" && isGeminiConfigured()) return "gemini";
  if (isGeminiConfigured()) return "gemini";
  if (isClaudeConfigured()) return "claude";
  return null;
}

export function streamAI(opts: StreamOptions): Response {
  return aiProvider() === "claude" ? streamClaude(opts) : streamGemini(opts);
}
