/**
 * A small, safe expression evaluator (no eval). Supports + − × ÷ ^ mod, unary minus, postfix ! and %,
 * implicit multiplication (2π, 3(4), (1)(2)), constants π e Ans, and scientific functions.
 */
export type AngleMode = "deg" | "rad";

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };

const FUNCS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
  "ln", "log", "log2", "sqrt", "cbrt", "abs", "exp", "floor", "ceil", "round", "inv", "sq", "cube",
]);

export class CalcError extends Error {}

function tokenize(src: string): Tok[] {
  const s = src.replace(/\s+/g, "").replace(/√/g, "sqrt").replace(/∛/g, "cbrt").replace(/[−–]/g, "-").replace(/\*/g, "×").replace(/\//g, "÷");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      // Scientific notation like 1.5E-3
      if (s[j] === "E" && /[-+0-9]/.test(s[j + 1] ?? "")) {
        j++;
        if (s[j] === "-" || s[j] === "+") j++;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
      }
      const text = s.slice(i, j);
      if ((text.match(/\./g) ?? []).length > 1) throw new CalcError("Invalid number");
      out.push({ t: "num", v: Number(text) });
      i = j;
    } else if (/[a-zA-Zπ]/.test(c)) {
      if (c === "π") {
        out.push({ t: "id", v: "pi" });
        i++;
        continue;
      }
      let j = i;
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
      const word = s.slice(i, j);
      if (word === "mod") out.push({ t: "op", v: "mod" });
      else if (word === "log" && s.startsWith("2", j)) {
        out.push({ t: "id", v: "log2" });
        j++;
      } else if (word === "log" && s.startsWith("10", j)) {
        out.push({ t: "id", v: "log" });
        j += 2;
      } else out.push({ t: "id", v: word });
      i = j;
    } else if ("+-×÷^()!%".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
    } else {
      throw new CalcError(`Unexpected “${c}”`);
    }
  }
  return out;
}

export function evaluate(src: string, angle: AngleMode = "deg", ans = 0): number {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => peek()?.t === "op" && peek()!.v === v;
  const toRad = (x: number) => (angle === "deg" ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (angle === "deg" ? (x * 180) / Math.PI : x);
  const snap = (x: number) => (Math.abs(x) < 1e-12 ? 0 : x);

  const startsPrimary = () => {
    const k = peek();
    return !!k && (k.t === "num" || k.t === "id" || (k.t === "op" && k.v === "("));
  };

  function expr(): number {
    let v = term();
    while (isOp("+") || isOp("-")) {
      const op = toks[p++].v;
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  function term(): number {
    let v = unary();
    for (;;) {
      if (isOp("×") || isOp("÷") || isOp("mod")) {
        const op = toks[p++].v;
        const r = unary();
        if (op === "×") v *= r;
        else if (op === "÷") {
          if (r === 0) throw new CalcError("Cannot divide by zero");
          v /= r;
        } else {
          if (r === 0) throw new CalcError("Cannot divide by zero");
          v = ((v % r) + r) % r;
        }
      } else if (startsPrimary()) {
        v *= unary(); // implicit multiplication
      } else break;
    }
    return v;
  }

  function unary(): number {
    if (isOp("-")) {
      p++;
      return -unary();
    }
    if (isOp("+")) {
      p++;
      return unary();
    }
    return power();
  }

  function power(): number {
    const base = postfix();
    if (isOp("^")) {
      p++;
      const e = unary(); // right-associative, allows 2^-3
      const r = Math.pow(base, e);
      if (Number.isNaN(r)) throw new CalcError("Invalid power");
      return r;
    }
    return base;
  }

  function postfix(): number {
    let v = primary();
    for (;;) {
      if (isOp("!")) {
        p++;
        v = factorial(v);
      } else if (isOp("%")) {
        p++;
        v = v / 100;
      } else break;
    }
    return v;
  }

  function primary(): number {
    const k = peek();
    if (!k) throw new CalcError("Incomplete expression");
    if (k.t === "num") {
      p++;
      return k.v;
    }
    if (k.t === "op" && k.v === "(") {
      p++;
      const v = expr();
      if (isOp(")")) p++;
      // Unclosed brackets are closed automatically at the end, like most calculators.
      else if (p < toks.length) throw new CalcError("Missing )");
      return v;
    }
    if (k.t === "id") {
      p++;
      const name = k.v.toLowerCase();
      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      if (name === "ans") return ans;
      if (FUNCS.has(name)) {
        const x = isOp("(") ? primary() : postfix();
        return applyFn(name, x);
      }
      throw new CalcError(`Unknown “${k.v}”`);
    }
    throw new CalcError(`Unexpected “${k.v}”`);
  }

  function applyFn(name: string, x: number): number {
    switch (name) {
      case "sin": return snap(Math.sin(toRad(x)));
      case "cos": return snap(Math.cos(toRad(x)));
      case "tan": {
        if (angle === "deg" && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-12) throw new CalcError("tan is undefined here");
        return snap(Math.tan(toRad(x)));
      }
      case "asin": if (x < -1 || x > 1) throw new CalcError("asin needs −1 ≤ x ≤ 1"); return fromRad(Math.asin(x));
      case "acos": if (x < -1 || x > 1) throw new CalcError("acos needs −1 ≤ x ≤ 1"); return fromRad(Math.acos(x));
      case "atan": return fromRad(Math.atan(x));
      case "sinh": return Math.sinh(x);
      case "cosh": return Math.cosh(x);
      case "tanh": return Math.tanh(x);
      case "asinh": return Math.asinh(x);
      case "acosh": if (x < 1) throw new CalcError("acosh needs x ≥ 1"); return Math.acosh(x);
      case "atanh": if (x <= -1 || x >= 1) throw new CalcError("atanh needs −1 < x < 1"); return Math.atanh(x);
      case "ln": if (x <= 0) throw new CalcError("ln needs x > 0"); return Math.log(x);
      case "log": if (x <= 0) throw new CalcError("log needs x > 0"); return Math.log10(x);
      case "log2": if (x <= 0) throw new CalcError("log₂ needs x > 0"); return Math.log2(x);
      case "sqrt": if (x < 0) throw new CalcError("√ of a negative number"); return Math.sqrt(x);
      case "cbrt": return Math.cbrt(x);
      case "abs": return Math.abs(x);
      case "exp": return Math.exp(x);
      case "floor": return Math.floor(x);
      case "ceil": return Math.ceil(x);
      case "round": return Math.round(x);
      case "inv": if (x === 0) throw new CalcError("Cannot divide by zero"); return 1 / x;
      case "sq": return x * x;
      case "cube": return x * x * x;
    }
    throw new CalcError(`Unknown function ${name}`);
  }

  if (!toks.length) return 0;
  const v = expr();
  if (p < toks.length) {
    const rest = toks[p];
    throw new CalcError(rest.t === "op" && rest.v === ")" ? "Too many )" : "Invalid expression");
  }
  if (!Number.isFinite(v)) throw new CalcError(Number.isNaN(v) ? "Invalid input" : "Overflow");
  return v;
}

export function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) throw new CalcError("n! needs a whole number ≥ 0");
  if (n > 170) throw new CalcError("Overflow");
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

/** Formats a result the way calculators do: up to 12 significant digits, scientific for huge/tiny values. */
export function formatNumber(v: number): string {
  if (Object.is(v, -0)) v = 0;
  if (v === 0) return "0";
  const abs = Math.abs(v);
  if (abs >= 1e15 || abs < 1e-9) {
    return v.toExponential(10).replace(/\.?0+e/, "e").replace("e+", "E").replace("e-", "E-");
  }
  const s = String(Number(v.toPrecision(12)));
  const [int, frac] = s.split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac ? "." + frac : "");
}
