import { getApiUserId } from "@/lib/auth";
import { getProblem, sameOutput } from "@/lib/arena/problem";
import { judge, JUDGE_LANGUAGES, type JudgeCase } from "@/lib/exec/run";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 120;

type Verdict = "accepted" | "wrong_answer" | "runtime_error" | "compile_error" | "time_limit";

export type CaseReport = {
  index: number;
  sample: boolean;
  verdict: Verdict;
  input: string;
  expected: string;
  output: string;
  stderr: string;
  ms: number;
};

export type JudgeReport = {
  mode: "run" | "submit" | "custom";
  verdict: Verdict;
  passed: number;
  total: number;
  runtime_ms: number;
  compile_output?: string;
  cases: CaseReport[];
  /** Custom-input run: just the program's output. */
  custom?: { output: string; stderr: string; ms: number; status: string };
};

const clip = (s: string, n = 4000) => (s.length > n ? s.slice(0, n) + "\n…" : s);

function verdictOf(c: JudgeCase, expected: string): Verdict {
  if (c.status === "time_limit") return "time_limit";
  if (c.status === "runtime_error") return "runtime_error";
  return sameOutput(c.stdout, expected) ? "accepted" : "wrong_answer";
}

/**
 * mode "run": the sample tests. mode "custom": your own input. mode "submit": samples + hidden tests,
 * recorded as a submission (accepted submissions count as solved).
 */
export async function POST(request: Request) {
  const userId = await getApiUserId();
  if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: number; language?: string; code?: string; mode?: string; stdin?: string } | null;
  const id = Number(body?.id);
  const language = body?.language ?? "";
  const code = typeof body?.code === "string" ? body.code : "";
  const mode = body?.mode === "submit" ? "submit" : body?.mode === "custom" ? "custom" : "run";
  if (!JUDGE_LANGUAGES.includes(language)) return Response.json({ error: "Pick a supported language." }, { status: 400 });
  if (!code.trim()) return Response.json({ error: "Write your solution first." }, { status: 400 });
  if (code.length > 100_000) return Response.json({ error: "Your code is too long." }, { status: 413 });

  const problem = await getProblem(id).catch(() => null);
  if (!problem) return Response.json({ error: "Unknown problem." }, { status: 404 });
  const { detail } = problem;

  if (mode === "custom") {
    const stdin = typeof body?.stdin === "string" ? body.stdin.slice(0, 50_000) : "";
    const r = await judge(language, code, [stdin], 5);
    if (r.kind === "unavailable") return Response.json({ error: r.message }, { status: 503 });
    if (r.kind === "compile_error") {
      return Response.json({ mode, verdict: "compile_error", passed: 0, total: 0, runtime_ms: 0, compile_output: r.compileOutput, cases: [] } satisfies JudgeReport);
    }
    const c = r.cases[0];
    return Response.json({
      mode,
      verdict: c.status === "ok" ? "accepted" : c.status === "time_limit" ? "time_limit" : "runtime_error",
      passed: 0,
      total: 0,
      runtime_ms: c.ms,
      cases: [],
      custom: { output: c.stdout, stderr: c.stderr, ms: c.ms, status: c.status },
    } satisfies JudgeReport);
  }

  const tests = [
    ...detail.examples.map((e) => ({ input: e.input, output: e.output, sample: true })),
    ...(mode === "submit" ? detail.tests.map((t) => ({ ...t, sample: false })) : []),
  ];
  const r = await judge(language, code, tests.map((t) => t.input), 3);
  if (r.kind === "unavailable") return Response.json({ error: r.message }, { status: 503 });

  let report: JudgeReport;
  if (r.kind === "compile_error") {
    report = { mode, verdict: "compile_error", passed: 0, total: tests.length, runtime_ms: 0, compile_output: r.compileOutput, cases: [] };
  } else {
    const cases: CaseReport[] = r.cases.map((c, i) => ({
      index: i,
      sample: tests[i].sample,
      verdict: verdictOf(c, tests[i].output),
      input: clip(tests[i].input),
      expected: clip(tests[i].output),
      output: clip(c.stdout),
      stderr: clip(c.stderr, 2000),
      ms: c.ms,
    }));
    const firstFail = cases.find((c) => c.verdict !== "accepted");
    report = {
      mode,
      verdict: firstFail?.verdict ?? "accepted",
      passed: cases.filter((c) => c.verdict === "accepted").length,
      total: tests.length,
      runtime_ms: Math.max(0, ...cases.map((c) => c.ms)),
      compile_output: r.compileOutput || undefined,
      // On submit, show the samples plus the first failing hidden test (like LeetCode).
      cases: mode === "run" ? cases : cases.filter((c) => c.sample || c === firstFail),
    };
  }

  if (mode === "submit") {
    const { error } = await createAdminClient()
      .from("arena_submissions")
      .insert({ user_id: userId, problem_id: id, language, code, status: report.verdict, passed: report.passed, total: report.total, runtime_ms: report.runtime_ms });
    if (error) console.error("[arena] save submission", error);
  }
  return Response.json(report);
}
