import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateGeminiJson } from "@/lib/ai/gemini";
import { judge, sameOutput } from "@/lib/exec/run";

export type ArenaRow = { id: number; slug: string; title: string; difficulty: "easy" | "medium" | "hard"; topic: string; tags: string[]; summary: string };

/** Everything stored for a problem. `tests` (with outputs) never leave the server. */
export type ArenaDetail = {
  statement: string;
  input_format: string;
  output_format: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  tests: { input: string; output: string }[];
  hints: string[];
  approach: string;
  complexity: string;
  reference: string;
};

/** What the browser receives. */
export type PublicProblem = ArenaRow &
  Pick<ArenaDetail, "statement" | "input_format" | "output_format" | "constraints" | "examples" | "hints" | "approach" | "complexity"> & {
    test_count: number;
  };

const str = { type: "string" } as const;
const SCHEMA = {
  type: "object",
  properties: {
    statement: str,
    input_format: str,
    output_format: str,
    constraints: { type: "array", items: str },
    examples: { type: "array", items: { type: "object", properties: { input: str, explanation: str }, required: ["input", "explanation"] } },
    tests: { type: "array", items: { type: "object", properties: { input: str }, required: ["input"] } },
    hints: { type: "array", items: str },
    approach: str,
    complexity: str,
    reference_python: str,
  },
  required: ["statement", "input_format", "output_format", "constraints", "examples", "tests", "hints", "approach", "complexity", "reference_python"],
};

const SYSTEM = `You are the problem setter for Campus Buddy's Programming Arena, a LeetCode-style judge where programs read STANDARD INPUT and write STANDARD OUTPUT (any language).

Write a complete, original, unambiguous problem for the given title and summary:
- "statement": the story/task in Markdown (no headings), 1–3 short paragraphs. Use $…$ LaTeX only for simple maths.
- "input_format" / "output_format": the exact stdin layout (line by line) and the exact output. The output must be a single deterministic answer — if several answers could be valid, define a unique one (e.g. lexicographically smallest, or print a count/value instead).
- Represent linked lists, trees and graphs with plain text (e.g. a tree as a level-order list with -1 for null, a graph as "n m" then m edge lines).
- "constraints": realistic bounds matching the difficulty.
- "examples": 2–3 sample inputs with a short "explanation" of the expected answer (outputs are computed for you).
- "tests": 10 hidden test inputs: include minimum-size/edge cases, tricky cases and 2–3 larger inputs (keep each input under 6,000 characters).
- "hints": 2–3 short, progressive hints that don't give the full solution away.
- "approach": the simplest optimal approach explained in 2–3 clear sentences. "complexity": time and space.
- "reference_python": a correct, efficient Python 3 solution that reads ALL of stdin (sys.stdin.read()) and prints the answer exactly in the output format. It is run on every input to produce the expected outputs, so it must be correct and handle every edge case.`;

type Generated = Omit<ArenaDetail, "examples" | "tests" | "reference"> & {
  examples: { input: string; explanation: string }[];
  tests: { input: string }[];
  reference_python: string;
};

const clean = (s: string) => s.replace(/\r\n?/g, "\n").replace(/\s+$/, "") + "\n";

async function generate(p: ArenaRow, feedback?: string): Promise<ArenaDetail | string> {
  const prompt = `Title: ${p.title}
Difficulty: ${p.difficulty}
Topic: ${p.topic}${p.tags.length ? ` (${p.tags.join(", ")})` : ""}
Summary: ${p.summary}${feedback ? `\n\nA previous attempt failed: ${feedback}\nFix the reference solution and inputs.` : ""}`;
  const g = await generateGeminiJson<Generated>({ system: SYSTEM, prompt, schema: SCHEMA, effort: "high", maxTokens: 16_000, temperature: 0.4 });
  const examples = (g.examples ?? []).filter((e) => e?.input?.trim()).slice(0, 3);
  const tests = (g.tests ?? []).filter((t) => t?.input?.trim() && t.input.length <= 20_000).slice(0, 12);
  if (examples.length < 1 || tests.length < 4 || !g.reference_python?.trim()) return "incomplete problem";

  const inputs = [...examples.map((e) => clean(e.input)), ...tests.map((t) => clean(t.input))];
  const run = await judge("python", g.reference_python, inputs, 6);
  if (run.kind === "unavailable") throw new Error(run.message);
  if (run.kind === "compile_error") return `reference solution has a syntax error: ${run.compileOutput.slice(0, 400)}`;
  const bad = run.cases.findIndex((c) => c.status !== "ok" || !c.stdout.trim());
  if (bad >= 0) return `reference solution failed on input #${bad + 1} (${run.cases[bad].status}): ${run.cases[bad].stderr.slice(0, 400)}`;

  const outputs = run.cases.map((c) => clean(c.stdout));
  return {
    statement: g.statement,
    input_format: g.input_format,
    output_format: g.output_format,
    constraints: g.constraints ?? [],
    examples: examples.map((e, i) => ({ input: inputs[i], output: outputs[i], explanation: e.explanation })),
    tests: tests.map((_, i) => ({ input: inputs[examples.length + i], output: outputs[examples.length + i] })),
    hints: g.hints ?? [],
    approach: g.approach,
    complexity: g.complexity,
    reference: g.reference_python,
  };
}

const preparing = new Map<number, Promise<ArenaDetail>>();

/** Loads a problem, generating and verifying its statement and tests on first use. */
export async function getProblem(id: number): Promise<{ row: ArenaRow; detail: ArenaDetail } | null> {
  const admin = createAdminClient();
  const [{ data: row }, { data: stored }] = await Promise.all([
    admin.from("arena_problems").select("id, slug, title, difficulty, topic, tags, summary").eq("id", id).maybeSingle(),
    admin.from("arena_problem_details").select("detail").eq("problem_id", id).maybeSingle(),
  ]);
  if (!row) return null;
  if (stored?.detail) return { row: row as ArenaRow, detail: stored.detail as ArenaDetail };

  let job = preparing.get(id);
  if (!job) {
    job = (async () => {
      let feedback: string | undefined;
      for (let attempt = 0; attempt < 3; attempt++) {
        const result = await generate(row as ArenaRow, feedback);
        if (typeof result !== "string") {
          await admin.from("arena_problem_details").upsert({ problem_id: id, detail: result });
          await admin.from("arena_problems").update({ ready: true }).eq("id", id);
          return result;
        }
        feedback = result;
      }
      throw new Error("This problem couldn't be prepared right now. Please try again or pick another one.");
    })().finally(() => preparing.delete(id));
    preparing.set(id, job);
  }
  return { row: row as ArenaRow, detail: await job };
}

export function toPublic(row: ArenaRow, d: ArenaDetail): PublicProblem {
  return {
    ...row,
    statement: d.statement,
    input_format: d.input_format,
    output_format: d.output_format,
    constraints: d.constraints,
    examples: d.examples,
    hints: d.hints,
    approach: d.approach,
    complexity: d.complexity,
    test_count: d.examples.length + d.tests.length,
  };
}

export { sameOutput };
