import "server-only";
import { LANGUAGE_BY_ID } from "@/lib/exec/languages";

/**
 * Code runs on Wandbox's free sandbox (wandbox.org) — never on this machine.
 *
 * Wandbox rate-limits bursts (about 4 requests at once), so judging many test cases with one
 * request per test isn't possible. Instead the main languages run through a small Bash script
 * inside one sandbox request: compile once, then run every test with its own time limit.
 */

export type RunStatus = "ok" | "compile_error" | "runtime_error" | "time_limit" | "unavailable";

export type RunResult = {
  ok: boolean;
  status: RunStatus;
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  ms: number;
};

export type JudgeCase = { stdout: string; stderr: string; exitCode: number; ms: number; status: RunStatus };
export type JudgeResult =
  | { kind: "compile_error"; compileOutput: string }
  | { kind: "unavailable"; message: string }
  | { kind: "ran"; cases: JudgeCase[]; compileOutput: string };

const W = "/opt/wandbox";
const GCC = `${W}/gcc-13.2.0`;

/** Compile and run commands for the batch judge. `$F` is the source file name. */
const RECIPES: Record<string, { file: string; compile?: string; run: string; slowStart?: number }> = {
  python: { file: "main.py", run: `${W}/cpython-3.13.8/bin/python3 main.py` },
  c: { file: "main.c", compile: `${GCC}/bin/gcc -O2 -std=gnu17 -o main main.c -lm`, run: "./main" },
  cpp: { file: "main.cpp", compile: `${GCC}/bin/g++ -O2 -std=gnu++20 -o main main.cpp`, run: "./main" },
  java: { file: "Main.java", compile: `${W}/openjdk-jdk-22+36/bin/javac -encoding UTF-8 Main.java`, run: `${W}/openjdk-jdk-22+36/bin/java -Xss64m -XX:+UseSerialGC Main`, slowStart: 1 },
  javascript: { file: "main.js", run: `${W}/nodejs-20.17.0/bin/node --stack-size=65500 main.js` },
  typescript: {
    file: "main.ts",
    compile: `${W}/nodejs-20.17.0/bin/node ${W}/typescript-5.6.2-nodejs-20.17.0/node_modules/typescript/bin/tsc --target es2022 --module commonjs --types node --skipLibCheck main.ts || ${W}/nodejs-20.17.0/bin/node ${W}/typescript-5.6.2-nodejs-20.17.0/node_modules/typescript/bin/tsc --target es2022 --module commonjs --noCheck main.ts`,
    run: `${W}/nodejs-20.17.0/bin/node main.js`,
  },
  csharp: { file: "main.cs", compile: `${W}/mono-6.12.0.199/bin/mcs -optimize+ -out:main.exe main.cs`, run: `${W}/mono-6.12.0.199/bin/mono main.exe` },
  go: { file: "main.go", compile: `GOCACHE=$PWD/.gocache GOPATH=$PWD/.gopath ${W}/go-1.23.2/bin/go build -o main main.go`, run: "./main" },
  rust: { file: "main.rs", compile: `${W}/rust-1.82.0/bin/rustc -O --edition 2021 -o main main.rs`, run: "./main" },
  ruby: { file: "main.rb", run: `${W}/ruby-3.4.9/bin/ruby main.rb` },
  php: { file: "main.php", run: `${W}/php-8.3.12/bin/php main.php` },
  perl: { file: "main.pl", run: `${W}/perl-5.42.0/bin/perl main.pl` },
  lua: { file: "main.lua", run: `${W}/lua-5.4.7/bin/lua main.lua` },
  haskell: { file: "main.hs", compile: `${W}/ghc-9.10.1/bin/ghc -O -o main main.hs`, run: "./main" },
  r: { file: "main.r", run: `${W}/r-4.4.1/bin/Rscript main.r`, slowStart: 3 },
  julia: { file: "main.jl", run: `${W}/julia-1.10.5/bin/julia main.jl`, slowStart: 8 },
  bash: { file: "main.sh", run: "bash main.sh" },
};

export const JUDGE_LANGUAGES = Object.keys(RECIPES);

const MAX_OUT = 64_000;
const clip = (s: string) => (s.length > MAX_OUT ? s.slice(0, MAX_OUT) + "\n…(output truncated)" : s);
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const unb64 = (s: string) => Buffer.from(s.trim(), "base64").toString("utf8");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type WandboxReply = {
  status?: string;
  signal?: string;
  compiler_error?: string;
  compiler_output?: string;
  program_output?: string;
  program_error?: string;
};

/** One Wandbox request, retrying politely when the sandbox is rate-limiting or busy. */
async function wandbox(payload: Record<string, unknown>, deadline: number): Promise<WandboxReply | "unavailable"> {
  for (let attempt = 0; Date.now() < deadline; attempt++) {
    try {
      const res = await fetch("https://wandbox.org/api/compile.json", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "CampusBuddy/1.0 (student coding practice)" },
        body: JSON.stringify({ save: false, ...payload }),
        signal: AbortSignal.timeout(Math.max(5_000, deadline - Date.now())),
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(Math.min(2_500 * (attempt + 1), 8_000));
        continue;
      }
      if (!res.ok) return "unavailable";
      return (await res.json()) as WandboxReply;
    } catch {
      if (Date.now() >= deadline) break;
      await sleep(1_500);
    }
  }
  return "unavailable";
}

/** Compiles once and runs every input with a per-test time limit, all inside one sandbox request. */
export async function judge(languageId: string, code: string, inputs: string[], perTestSeconds = 4): Promise<JudgeResult> {
  const recipe = RECIPES[languageId];
  if (!recipe) return { kind: "unavailable", message: "This language can't be judged." };

  const lines = [
    "set +e",
    "mkdir -p /tmp/cb_$$ && cd /tmp/cb_$$ || cd $HOME",
    `export LD_LIBRARY_PATH=${GCC}/lib64:$LD_LIBRARY_PATH HOME=$PWD`,
    `echo '${b64(code)}' | base64 -d > ${recipe.file}`,
  ];
  if (recipe.compile) {
    lines.push(
      `( ${recipe.compile} ) > compile.txt 2>&1`,
      `if [ $? -ne 0 ]; then echo "@@COMPILE_FAIL@@"; head -c 20000 compile.txt | base64 -w0; echo; exit 0; fi`,
      `echo "@@COMPILE_OK@@"; head -c 8000 compile.txt | base64 -w0; echo`,
    );
  }
  const limit = perTestSeconds + (recipe.slowStart ?? 0);
  inputs.forEach((input, i) => {
    lines.push(
      `echo '${b64(input)}' | base64 -d > in${i}`,
      `s=$(date +%s%N); timeout -s KILL ${limit} ${recipe.run} < in${i} > out${i} 2> err${i}; c=$?; e=$(date +%s%N)`,
      `echo "@@CASE ${i} $c $(( (e - s) / 1000000 ))@@"; head -c ${MAX_OUT} out${i} | base64 -w0; echo; head -c 8000 err${i} | base64 -w0; echo`,
      // An infinite loop would burn the time of every remaining test — stop at the first time-out.
      `if [ $c -eq 137 ]; then exit 0; fi`,
    );
  });

  const reply = await wandbox({ compiler: "bash", code: lines.join("\n"), stdin: "" }, Date.now() + 90_000);
  if (reply === "unavailable") return { kind: "unavailable", message: "The code runner is busy right now. Please try again in a few seconds." };

  const out = reply.program_output ?? "";
  const rows = out.split("\n");
  const compileFail = rows.indexOf("@@COMPILE_FAIL@@");
  if (compileFail >= 0) return { kind: "compile_error", compileOutput: clip(unb64(rows[compileFail + 1] ?? "")) };
  const compileOk = rows.indexOf("@@COMPILE_OK@@");
  const compileOutput = compileOk >= 0 ? unb64(rows[compileOk + 1] ?? "") : "";

  const cases: JudgeCase[] = inputs.map(() => ({ stdout: "", stderr: "Skipped — an earlier test exceeded the time limit.", exitCode: 137, ms: 0, status: "time_limit" }));
  rows.forEach((row, idx) => {
    const m = row.match(/^@@CASE (\d+) (\d+) (\d+)@@$/);
    if (!m) return;
    const i = Number(m[1]);
    const exitCode = Number(m[2]);
    const status: RunStatus = exitCode === 137 || exitCode === 124 ? "time_limit" : exitCode !== 0 ? "runtime_error" : "ok";
    cases[i] = {
      stdout: clip(unb64(rows[idx + 1] ?? "")),
      stderr: status === "time_limit" ? `Time limit exceeded (${limit}s).` : clip(unb64(rows[idx + 2] ?? "")),
      exitCode,
      ms: Number(m[3]),
      status,
    };
  });
  return { kind: "ran", cases, compileOutput };
}

/** Runs a program once with custom input. */
export async function runCode(languageId: string, code: string, stdin: string): Promise<RunResult> {
  const started = Date.now();
  const lang = LANGUAGE_BY_ID[languageId];
  if (!lang) return { ok: false, status: "unavailable", stdout: "", stderr: "Unsupported language.", compileOutput: "", exitCode: null, ms: 0 };

  if (RECIPES[languageId]) {
    const r = await judge(languageId, code, [stdin], 10);
    if (r.kind === "unavailable") return { ok: false, status: "unavailable", stdout: "", stderr: r.message, compileOutput: "", exitCode: null, ms: Date.now() - started };
    if (r.kind === "compile_error") return { ok: false, status: "compile_error", stdout: "", stderr: "", compileOutput: r.compileOutput, exitCode: 1, ms: Date.now() - started };
    const c = r.cases[0];
    return { ok: c.status === "ok", status: c.status, stdout: c.stdout, stderr: c.stderr, compileOutput: r.compileOutput, exitCode: c.exitCode, ms: c.ms };
  }

  // Everything else uses Wandbox's own compiler presets.
  const j = await wandbox(
    { compiler: lang.compiler, code, stdin, options: lang.options ?? "", "compiler-option-raw": lang.compilerOptionRaw ?? "" },
    Date.now() + 60_000,
  );
  if (j === "unavailable") {
    return { ok: false, status: "unavailable", stdout: "", stderr: "The code runner is busy right now. Please try again in a few seconds.", compileOutput: "", exitCode: null, ms: Date.now() - started };
  }
  const compileOutput = [j.compiler_output, j.compiler_error].filter(Boolean).join("\n");
  const exitCode = j.status !== undefined && j.status !== "" ? Number(j.status) : null;
  const stdout = clip(j.program_output ?? "");
  const stderr = clip(j.program_error ?? "");
  const killed = /Killed|CPU time limit|SIGKILL|SIGXCPU/i.test(`${j.signal ?? ""} ${stderr}`);
  const compileFailed = Boolean(j.compiler_error) && !j.program_output && !j.program_error && exitCode !== 0;
  const status: RunStatus = compileFailed ? "compile_error" : killed ? "time_limit" : exitCode ? "runtime_error" : "ok";
  return { ok: status === "ok", status, stdout, stderr, compileOutput: clip(compileOutput), exitCode, ms: Date.now() - started };
}

/** Compares outputs the way online judges do: ignore trailing spaces and trailing blank lines. */
export function sameOutput(actual: string, expected: string) {
  const norm = (s: string) =>
    s
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""))
      .join("\n")
      .replace(/\n+$/, "");
  return norm(actual) === norm(expected);
}
