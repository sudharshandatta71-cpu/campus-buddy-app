import { getApiUserId } from "@/lib/auth";
import { LANGUAGE_BY_ID } from "@/lib/exec/languages";
import { runCode } from "@/lib/exec/run";

/** Runs a program with custom input (Codex, Arena "Run", pair programming). */
export async function POST(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { language?: string; code?: string; stdin?: string } | null;
  const language = body?.language ?? "";
  const code = typeof body?.code === "string" ? body.code : "";
  const stdin = typeof body?.stdin === "string" ? body.stdin : "";
  if (!LANGUAGE_BY_ID[language]) return Response.json({ error: "Pick a supported language." }, { status: 400 });
  if (!code.trim()) return Response.json({ error: "Write some code first." }, { status: 400 });
  if (code.length > 100_000 || stdin.length > 50_000) return Response.json({ error: "Code or input is too large." }, { status: 413 });
  return Response.json(await runCode(language, code, stdin));
}
