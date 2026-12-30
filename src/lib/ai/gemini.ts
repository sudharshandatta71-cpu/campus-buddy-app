import "server-only";
import { ApiError, GoogleGenAI, type Content, type GenerateContentConfig, type Part, type ThinkingLevel } from "@google/genai";
import type Anthropic from "@anthropic-ai/sdk";
import { encodeNotice } from "@/lib/ai/protocol";
import type { StreamOptions } from "@/lib/ai/claude";
import { createSemaphore } from "@/lib/cache";

const aiGate = createSemaphore(24);

/**
 * Flash-Lite starts answering in about a second and has the most generous free quota,
 * so every tool uses it; tools that need more care (code generation) get extra thinking.
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const list = (v: string) => v.split(",").map((m) => m.trim()).filter(Boolean);
/** Tried in order when a model is overloaded (503) or rate-limited (429). */
const FALLBACK_MODELS = list(process.env.GEMINI_FALLBACK_MODELS || "gemini-3.1-flash-lite,gemini-3.7-flash,gemini-3.8-flash");

let client: GoogleGenAI | null = null;
function gemini() {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** Converts the app's (Anthropic-shaped) messages into Gemini contents. */
function toContents(messages: Anthropic.Beta.BetaMessageParam[]): Content[] {
  return messages.map((m) => {
    const blocks = typeof m.content === "string" ? [{ type: "text" as const, text: m.content }] : m.content;
    const parts: Part[] = [];
    for (const b of blocks) {
      if (b.type === "text") parts.push({ text: b.text });
      else if (b.type === "document") {
        const title = "title" in b && b.title ? b.title : "document";
        if (b.source.type === "text") {
          parts.push({ text: `<document title="${title}">\n${b.source.data}\n</document>` });
        } else if (b.source.type === "base64") {
          parts.push({ inlineData: { mimeType: b.source.media_type, data: b.source.data } });
        }
      } else if (b.type === "image" && b.source.type === "base64") {
        parts.push({ inlineData: { mimeType: b.source.media_type, data: b.source.data } });
      }
    }
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });
}

/** Thinking is the main source of delay before the first word, so keep it to the minimum each model allows. */
function thinkingFor(model: string, effort: StreamOptions["effort"], minimalAllowed = true): GenerateContentConfig["thinkingConfig"] {
  if (/^gemini-[3-9]/.test(model)) {
    const careful = effort === "high" || effort === "xhigh" || effort === "max";
    if (/lite/.test(model) && minimalAllowed && !careful) return { thinkingLevel: "MINIMAL" as ThinkingLevel };
    return { thinkingLevel: (effort === "max" || effort === "xhigh" ? "HIGH" : "LOW") as ThinkingLevel };
  }
  const budgets = { low: 0, medium: 2048, high: 8192, xhigh: 16384, max: 24576 } as const;
  return { thinkingBudget: budgets[effort] };
}

function friendlyError(err: unknown) {
  if (err instanceof ApiError) {
    if (err.status === 429) return "The free AI quota is used up for now. Please wait a minute and try again.";
    if (err.status === 400 && /api key/i.test(err.message)) return "The AI service key is invalid. Please contact the administrator.";
    if (err.status === 401 || err.status === 403) return "The AI service key is invalid or not allowed. Please contact the administrator.";
    if (err.status === 400) {
      if (/token|too large|exceeds/i.test(err.message)) return "This input is too large to process. Try a shorter text or document.";
      return "The request couldn't be processed. Please rephrase and try again.";
    }
    if (err.status >= 500) return "The AI service is temporarily unavailable. Please try again.";
  }
  return "Something went wrong while generating the answer. Please try again.";
}

/** Streams a Gemini reply as plain text, using the same wire format as streamClaude. */
export function streamGemini(opts: StreamOptions): Response {
  const encoder = new TextEncoder();
  const abort = new AbortController();
  opts.signal?.addEventListener("abort", () => abort.abort());

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      if (opts.prefix) controller.enqueue(encoder.encode(opts.prefix));
      try {
        const contents = toContents(opts.messages);
        const open = (model: string, minimalAllowed: boolean) =>
          gemini().models.generateContentStream({
            model,
            contents,
            config: {
              systemInstruction: opts.system,
              maxOutputTokens: Math.min(opts.maxTokens, 65_536),
              thinkingConfig: thinkingFor(model, opts.effort, minimalAllowed),
              abortSignal: abort.signal,
              ...(opts.jsonSchema ? { responseMimeType: "application/json", responseJsonSchema: opts.jsonSchema } : {}),
            },
          });

        // Busy (503) or rate-limited (429) before any output: retry once, then try fallback models.
        const attempts = [GEMINI_MODEL, GEMINI_MODEL, ...FALLBACK_MODELS];
        let stream: Awaited<ReturnType<typeof open>> | undefined;
        let releaseGate: (() => void) | undefined;
        try {
          releaseGate = await aiGate.acquire(abort.signal);
          let minimalAllowed = true;
          for (let i = 0; i < attempts.length; i++) {
            try {
              stream = await open(attempts[i], minimalAllowed);
              break;
            } catch (err) {
              if (err instanceof ApiError && err.status === 400 && /thinking level/i.test(err.message) && minimalAllowed) {
                minimalAllowed = false; // this model rejects MINIMAL — retry it at LOW
                i--;
                continue;
              }
              const retryable = err instanceof ApiError && (err.status === 503 || err.status === 429 || err.status === 500);
              if (!retryable || i === attempts.length - 1 || abort.signal.aborted) throw err;
              // Quota exhausted (429): retrying the same model won't help — move straight to the next one.
              if (err.status === 429) {
                while (i + 1 < attempts.length - 1 && attempts[i + 1] === attempts[i]) i++;
                continue;
              }
              await new Promise((r) => setTimeout(r, 400 * (i + 1)));
            }
          }
          if (!stream) throw new Error("No Gemini stream");
          let finish: string | undefined;
          for await (const chunk of stream) {
            const text = chunk.text;
            if (text) controller.enqueue(encoder.encode(text));
            finish = chunk.candidates?.[0]?.finishReason ?? finish;
          }
          if (finish === "MAX_TOKENS") {
            controller.enqueue(encoder.encode(encodeNotice("truncated", "The response reached its length limit. Ask me to continue for the rest.")));
          } else if (finish === "SAFETY" || finish === "PROHIBITED_CONTENT" || finish === "BLOCKLIST") {
            controller.enqueue(encoder.encode(encodeNotice("refusal", "I'm sorry — I can't help with that request. Please ask something else.")));
          }
        } finally {
          releaseGate?.();
        }
      } catch (err) {
        if (!abort.signal.aborted) {
          console.error("[gemini]", err);
          controller.enqueue(encoder.encode(encodeNotice("error", friendlyError(err))));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}

/**
 * One-shot structured generation (no streaming) for server-side jobs such as preparing an
 * Arena problem. Uses the same model fallbacks as streaming and returns parsed JSON.
 */
export async function generateGeminiJson<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort?: StreamOptions["effort"];
  maxTokens?: number;
  temperature?: number;
}): Promise<T> {
  return aiGate.run(async () => {
    const attempts = [GEMINI_MODEL, GEMINI_MODEL, ...FALLBACK_MODELS];
    let minimalAllowed = true;
    let lastError: unknown;
    for (let i = 0; i < attempts.length; i++) {
      try {
        const res = await gemini().models.generateContent({
          model: attempts[i],
          contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
          config: {
            systemInstruction: opts.system,
            maxOutputTokens: opts.maxTokens ?? 8192,
            temperature: opts.temperature,
            thinkingConfig: thinkingFor(attempts[i], opts.effort ?? "low", minimalAllowed),
            responseMimeType: "application/json",
            responseJsonSchema: opts.schema,
          },
        });
        return JSON.parse(res.text ?? "") as T;
      } catch (err) {
        lastError = err;
        if (err instanceof ApiError && err.status === 400 && /thinking level/i.test(err.message) && minimalAllowed) {
          minimalAllowed = false;
          i--;
          continue;
        }
        if (err instanceof SyntaxError) continue; // malformed JSON — try again
        const retryable = err instanceof ApiError && (err.status === 503 || err.status === 429 || err.status === 500);
        if (!retryable) break;
        if (err.status === 429) {
          while (i + 1 < attempts.length - 1 && attempts[i + 1] === attempts[i]) i++;
          continue;
        }
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
    throw new Error(friendlyError(lastError));
  });
}
