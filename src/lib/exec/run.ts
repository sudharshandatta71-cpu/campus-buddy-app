import "server-only";
import { createSemaphore } from "@/lib/cache";
import { LANGUAGE_BY_ID } from "@/lib/exec/languages";

const execGate = createSemaphore(16);

/**
 * Code runs in remote sandboxes — never on this machine.
 *
 * Primary runner: Godbolt (Compiler Explorer), which is fast, free, requires no API key,
 * and supports stdin + native compilation/execution across major languages.
 * For Python judging, a small subprocess harness runs every test case inside one request.
 * Fallback runner: Wandbox (wandbox.org), also used for languages Godbolt doesn't run
 * natively (JavaScript/Node, TypeScript, PHP, R, Bash, SQL).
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
  python: { file: "main.py", run: `${W}/cpython-3.13.18/bin/python3 main.py` },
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
  go: { file: "main.go", compile: `GOCACHE=$PWD/.gocache GOPATH=$PWD/.gopath ${W}/go-1.23.12/bin/go build -o main main.go`, run: "./main" },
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

const GODBOLT_COMPILERS: Record<string, { compiler: string; userArguments?: string }> = {
  python: { compiler: "python312" },
  cpp: { compiler: "g142", userArguments: "-O2 -std=gnu++20" },
  c: { compiler: "cg142", userArguments: "-O2 -std=gnu17 -lm" },
  java: { compiler: "java2600" },
  go: { compiler: "gl12413" },
  rust: { compiler: "r1940", userArguments: "-O" },
  csharp: { compiler: "dotnet90csharpcoreclr" },
  ruby: { compiler: "ruby347" },
  perl: { compiler: "perl5421" },
  lua: { compiler: "lua547" },
  haskell: { compiler: "ghc984" },
  julia: { compiler: "julia_1_10_13" },
  d: { compiler: "ldclatestci" },
  nim: { compiler: "nim2210" },
  pascal: { compiler: "fpc322" },
};

const MAX_OUT = 64_000;
const clip = (s: string) => (s.length > MAX_OUT ? s.slice(0, MAX_OUT) + "\n…(output truncated)" : s);
const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "");
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const unb64 = (s: string) => Buffer.from(s.trim(), "base64").toString("utf8");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type GodboltLine = { text?: string };
type GodboltReply = {
  code?: number;
  didExecute?: boolean;
  timedOut?: boolean;
  execTime?: number;
  stdout?: GodboltLine[];
  stderr?: GodboltLine[];
  buildResult?: {
    code?: number;
    stdout?: GodboltLine[];
    stderr?: GodboltLine[];
  };
};

const joinLines = (lines?: GodboltLine[]) => (lines ?? []).map((l) => l.text ?? "").join("\n");

async function godboltRequest(compiler: string, source: string, stdin: string, userArguments = "", timeoutMs = 25_000): Promise<GodboltReply | "unavailable"> {
  return execGate.run(async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://godbolt.org/api/compiler/${compiler}/compile`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "User-Agent": "CampusBuddy/1.0 (student coding practice)",
          },
          body: JSON.stringify({
            source,
            options: {
              userArguments,
              compilerOptions: { executorRequest: true },
              executeParameters: { args: "", stdin },
            },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.status === 429 || res.status >= 500) {
          if (attempt === 0) {
            await sleep(1_200);
            continue;
          }
          return "unavailable";
        }
        if (!res.ok) return "unavailable";
        return (await res.json()) as GodboltReply;
      } catch {
        if (attempt === 0) {
          await sleep(800);
          continue;
        }
        return "unavailable";
      }
    }
    return "unavailable";
  });
}

function parseGodboltCase(reply: GodboltReply, perTestSeconds: number): { kind: "compile_error"; compileOutput: string } | { kind: "case"; c: JudgeCase; compileOutput: string } {
  const buildCode = reply.buildResult?.code ?? 0;
  const compileOutput = clip(stripAnsi([joinLines(reply.buildResult?.stdout), joinLines(reply.buildResult?.stderr)].filter(Boolean).join("\n")));
  if (!reply.didExecute && buildCode !== 0) {
    return { kind: "compile_error", compileOutput: compileOutput || stripAnsi(joinLines(reply.stderr)) || "Compilation failed." };
  }
  const stdout = clip(stripAnsi(joinLines(reply.stdout)));
  const stderrRaw = stripAnsi(joinLines(reply.stderr));
  const ms = typeof reply.execTime === "number" ? Math.max(0, Math.round(reply.execTime)) : 0;
  if (reply.timedOut) {
    return {
      kind: "case",
      compileOutput,
      c: { stdout, stderr: `Time limit exceeded (${perTestSeconds}s).`, exitCode: 137, ms, status: "time_limit" },
    };
  }
  const exitCode = typeof reply.code === "number" ? reply.code : 0;
  const status: RunStatus = exitCode !== 0 ? "runtime_error" : "ok";
  return {
    kind: "case",
    compileOutput,
    c: { stdout, stderr: clip(stderrRaw), exitCode, ms, status },
  };
}

/** Runs all Python test cases isolated via subprocess inside a single Godbolt request. */
async function judgePythonGodbolt(code: string, inputs: string[], perTestSeconds: number): Promise<JudgeResult | null> {
  const limit = Math.max(1, Math.min(perTestSeconds, 8));
  const harness = `import base64, json, os, py_compile, subprocess, sys, tempfile, time
src = base64.b64decode(${JSON.stringify(b64(code))})
ins = [base64.b64decode(x) for x in json.loads(base64.b64decode(${JSON.stringify(b64(JSON.stringify(inputs.map(b64))))}).decode())]
with tempfile.TemporaryDirectory() as d:
    path = os.path.join(d, "main.py")
    with open(path, "wb") as f:
        f.write(src)
    try:
        py_compile.compile(path, doraise=True)
    except py_compile.PyCompileError as e:
        print("@@CB_COMPILE@@" + json.dumps(str(e)))
        sys.exit(0)
    res = []
    for inp in ins:
        t0 = time.monotonic()
        try:
            p = subprocess.run([sys.executable, path], input=inp, capture_output=True, timeout=${limit})
            ms = int((time.monotonic() - t0) * 1000)
            res.append({
                "rc": p.returncode,
                "out": p.stdout[:${MAX_OUT}].decode("utf-8", errors="replace"),
                "err": p.stderr[:8000].decode("utf-8", errors="replace"),
                "ms": ms,
                "tle": False,
            })
        except subprocess.TimeoutExpired:
            res.append({"rc": 137, "out": "", "err": "Time limit exceeded (${limit}s).", "ms": ${limit * 1000}, "tle": True})
            break
    print("@@CB_RES@@" + json.dumps(res))
`;
  const reply = await godboltRequest(GODBOLT_COMPILERS.python.compiler, harness, "", "", Math.min(60_000, 15_000 + inputs.length * limit * 1_000));
  if (reply === "unavailable") return null;
  const out = joinLines(reply.stdout);
  const compIdx = out.indexOf("@@CB_COMPILE@@");
  if (compIdx >= 0) {
    try {
      const msg = JSON.parse(out.slice(compIdx + "@@CB_COMPILE@@".length).split("\n")[0]) as string;
      return { kind: "compile_error", compileOutput: clip(msg) };
    } catch {
      return null;
    }
  }
  const resIdx = out.indexOf("@@CB_RES@@");
  if (resIdx < 0) return null;
  try {
    const raw = JSON.parse(out.slice(resIdx + "@@CB_RES@@".length).split("\n")[0]) as { rc: number; out: string; err: string; ms: number; tle: boolean }[];
    const cases: JudgeCase[] = inputs.map((_, i) => {
      const r = raw[i];
      if (!r) return { stdout: "", stderr: "Skipped — an earlier test exceeded the time limit.", exitCode: 137, ms: 0, status: "time_limit" };
      const status: RunStatus = r.tle || r.rc === 137 || r.rc === -9 ? "time_limit" : r.rc !== 0 ? "runtime_error" : "ok";
      return { stdout: clip(r.out), stderr: clip(r.err), exitCode: r.rc, ms: r.ms, status };
    });
    return { kind: "ran", cases, compileOutput: "" };
  } catch {
    return null;
  }
}

async function judgeGodbolt(languageId: string, code: string, inputs: string[], perTestSeconds: number): Promise<JudgeResult | null> {
  if (languageId === "python") return judgePythonGodbolt(code, inputs, perTestSeconds);
  const spec = GODBOLT_COMPILERS[languageId];
  if (!spec) return null;

  if (inputs.length === 0) return { kind: "ran", cases: [], compileOutput: "" };

  // Run the first case first so compile errors and runner outages fail fast in one request.
  const firstReply = await godboltRequest(spec.compiler, code, inputs[0], spec.userArguments, 30_000);
  if (firstReply === "unavailable") return null;
  const first = parseGodboltCase(firstReply, perTestSeconds);
  if (first.kind === "compile_error") return first;

  const cases: JudgeCase[] = inputs.map(() => ({ stdout: "", stderr: "Skipped — an earlier test exceeded the time limit.", exitCode: 137, ms: 0, status: "time_limit" }));
  cases[0] = first.c;
  if (first.c.status === "time_limit" || inputs.length === 1) {
    return { kind: "ran", cases, compileOutput: first.compileOutput };
  }

  // Run remaining cases with bounded concurrency.
  const concurrency = 4;
  let next = 1;
  let aborted = false;
  const worker = async () => {
    while (next < inputs.length && !aborted) {
      const i = next++;
      const r = await godboltRequest(spec.compiler, code, inputs[i], spec.userArguments, 25_000);
      if (r === "unavailable") {
        aborted = true;
        return;
      }
      const parsed = parseGodboltCase(r, perTestSeconds);
      if (parsed.kind === "compile_error") {
        aborted = true;
        return;
      }
      cases[i] = parsed.c;
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, inputs.length - 1) }, worker));
  if (aborted) return null;
  return { kind: "ran", cases, compileOutput: first.compileOutput };
}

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
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const res = await fetch("https://wandbox.org/api/compile.json", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "CampusBuddy/1.0 (student coding practice)" },
        body: JSON.stringify({ save: false, ...payload }),
        signal: AbortSignal.timeout(Math.min(15_000, Math.max(3_000, remaining))),
      });
      if (res.status === 429 || res.status >= 500) {
        if (attempt >= 1 || Date.now() + 2_500 >= deadline) return "unavailable";
        await sleep(Math.min(2_500 * (attempt + 1), 5_000));
        continue;
      }
      if (!res.ok) return "unavailable";
      return (await res.json()) as WandboxReply;
    } catch {
      if (attempt >= 1 || Date.now() + 1_500 >= deadline) break;
      await sleep(1_500);
    }
  }
  return "unavailable";
}

/** Compiles once and runs every input with a per-test time limit. */
export async function judge(languageId: string, code: string, inputs: string[], perTestSeconds = 4): Promise<JudgeResult> {
  const recipe = RECIPES[languageId];
  if (!recipe) return { kind: "unavailable", message: "This language can't be judged." };

  if (GODBOLT_COMPILERS[languageId]) {
    const gb = await judgeGodbolt(languageId, code, inputs, perTestSeconds);
    if (gb) return gb;
  }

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

  const wandboxDeadline = GODBOLT_COMPILERS[languageId] ? 18_000 : 30_000;
  const reply = await wandbox({ compiler: "bash", code: lines.join("\n"), stdin: "" }, Date.now() + wandboxDeadline);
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

  if (GODBOLT_COMPILERS[languageId]) {
    const spec = GODBOLT_COMPILERS[languageId];
    const reply = await godboltRequest(spec.compiler, code, stdin, spec.userArguments, 25_000);
    if (reply !== "unavailable") {
      const parsed = parseGodboltCase(reply, 10);
      if (parsed.kind === "compile_error") return { ok: false, status: "compile_error", stdout: "", stderr: "", compileOutput: parsed.compileOutput, exitCode: 1, ms: Date.now() - started };
      return { ok: parsed.c.status === "ok", status: parsed.c.status, stdout: parsed.c.stdout, stderr: parsed.c.stderr, compileOutput: parsed.compileOutput, exitCode: parsed.c.exitCode, ms: parsed.c.ms };
    }
  }

  // Everything else uses Wandbox's own compiler presets.
  const j = await wandbox(
    { compiler: lang.compiler, code, stdin, options: lang.options ?? "", "compiler-option-raw": lang.compilerOptionRaw ?? "" },
    Date.now() + 25_000,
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
