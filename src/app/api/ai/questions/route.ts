import { streamAI } from "@/lib/ai/stream";
import { QUESTIONS_SCHEMA, QUESTIONS_SYSTEM } from "@/lib/ai/prompts";
import { DIFFICULTIES, QUESTION_TYPES, maxQuestionsFor, type Difficulty, type QuestionType } from "@/lib/ai/catalog";
import { documentBlocks } from "@/lib/documents/server";
import { guard, jsonError, readJson } from "@/lib/ai/route-utils";

export const maxDuration = 300;

const TOKENS_PER_QUESTION: Record<QuestionType, number> = {
  mcq: 260,
  very_short: 150,
  short: 330,
  long: 900,
  mixed: 450,
};

const TYPE_INSTRUCTION: Record<QuestionType, string> = {
  mcq: 'All questions are multiple choice ("mcq").',
  very_short: 'All questions are very short answer ("very_short").',
  short: 'All questions are short answer ("short").',
  long: 'All questions are long answer ("long").',
  mixed:
    'Use a balanced mix of types — roughly 40% "mcq", 20% "very_short", 25% "short" and 15% "long" — grouped by type in that order.',
};

export async function POST(request: Request) {
  const auth = await guard();
  if (auth instanceof Response) return auth;

  const body = await readJson<{ document: unknown; type: unknown; count: unknown; difficulty: unknown }>(request);
  const blocks = documentBlocks(body?.document);
  if (typeof blocks === "string") return jsonError(blocks);

  const type = typeof body?.type === "string" && body.type in QUESTION_TYPES ? (body.type as QuestionType) : null;
  if (!type) return jsonError("Choose a question type.");

  const count = Number(body?.count);
  if (!Number.isInteger(count) || count < 1 || count > maxQuestionsFor(type)) {
    return jsonError(`Choose between 1 and ${maxQuestionsFor(type)} questions.`);
  }

  const difficulty: Difficulty = (DIFFICULTIES as readonly unknown[]).includes(body?.difficulty)
    ? (body?.difficulty as Difficulty)
    : "mixed";

  const instruction = [
    `Create exactly ${count} questions from the document above, each with its answer.`,
    TYPE_INSTRUCTION[type],
    difficulty === "mixed"
      ? "Difficulty: a balanced spread of easy, medium and hard."
      : `Difficulty: every question is "${difficulty}".`,
  ].join("\n");

  return streamAI({
    system: QUESTIONS_SYSTEM,
    messages: [{ role: "user", content: [...blocks, { type: "text", text: instruction }] }],
    effort: "medium",
    maxTokens: Math.min(64_000, 6_000 + count * TOKENS_PER_QUESTION[type] * 2),
    jsonSchema: QUESTIONS_SCHEMA as unknown as Record<string, unknown>,
    signal: request.signal,
  });
}
