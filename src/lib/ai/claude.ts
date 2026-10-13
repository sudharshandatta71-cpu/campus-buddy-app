import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { encodeNotice } from "@/lib/ai/protocol";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

// Server-side refusal fallback ("default" routing) is available on these models.
const SUPPORTS_DEFAULT_FALLBACK = /^claude-(opus-5-5|opus-5|sonnet-5-5|fable-5-1)$/;

let client: Anthropic | null = null;
function anthropic() {
  if (!client) client = new Anthropic();
  return client;
}

export function isClaudeConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export type StreamOptions = {
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  effort: Effort;
  maxTokens: number;
  /** Constrain the reply to a JSON schema (structured outputs). */
  jsonSchema?: Record<string, unknown>;
  /** Raw text sent before the model's reply (e.g. encoded sources). */
  prefix?: string;
  signal?: AbortSignal;
};

function friendlyError(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError) return "The AI service key is invalid. Please contact the administrator.";
  if (err instanceof Anthropic.PermissionDeniedError) return "The AI service denied this request.";
  if (err instanceof Anthropic.RateLimitError) return "Campus Buddy is very busy right now. Please try again in a moment.";
  if (err instanceof Anthropic.BadRequestError) {
    if (/credit balance/i.test(err.message)) {
      return "The AI service is out of credits. The administrator needs to add credits at console.anthropic.com → Billing.";
    }
    if (/too long|context|maximum/i.test(err.message)) return "This input is too large to process. Try a shorter text or document.";
    return "The request couldn't be processed. Please rephrase and try again.";
  }
  if (err instanceof Anthropic.InternalServerError) return "The AI service is temporarily unavailable. Please try again.";
  if (err instanceof Anthropic.APIConnectionError) return "Couldn't reach the AI service. Check your connection and retry.";
  if (err instanceof Anthropic.APIUserAbortError) return "Stopped.";
  return "Something went wrong while generating the answer. Please try again.";
}

/**
 * Streams Claude's text reply as a plain-text HTTP response.
 * Thinking stays server-side (display "omitted"); only answer text is forwarded.
 */
export function streamClaude(opts: StreamOptions): Response {
  const stream = anthropic().beta.messages.stream(
    {
      model: MODEL,
      max_tokens: opts.maxTokens,
      // A stable system prompt marked for caching keeps follow-up turns fast and cheap.
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: opts.messages,
      output_config: {
        effort: opts.effort,
        ...(opts.jsonSchema ? { format: { type: "json_schema", schema: opts.jsonSchema } } : {}),
      },
      ...(SUPPORTS_DEFAULT_FALLBACK.test(MODEL)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    },
    { signal: opts.signal },
  );

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      if (opts.prefix) controller.enqueue(encoder.encode(opts.prefix));
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(
            encoder.encode(encodeNotice("refusal", "I'm sorry — I can't help with that request. Please ask something else.")),
          );
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(
            encoder.encode(encodeNotice("truncated", "The response reached its length limit. Ask me to continue for the rest.")),
          );
        }
      } catch (err) {
        if (!(err instanceof Anthropic.APIUserAbortError)) {
          console.error("[claude]", err);
          controller.enqueue(encoder.encode(encodeNotice("error", friendlyError(err))));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
