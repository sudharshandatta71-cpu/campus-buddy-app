"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calculator, Delete, History, Trash2 } from "lucide-react";
import { ToolHeader } from "@/components/tools/tool-page";
import { CalcError, evaluate, formatNumber, type AngleMode } from "@/lib/calc/evaluate";
import { cn } from "@/lib/utils";

type Mode = "standard" | "scientific";
type Entry = { expr: string; result: string };

const OPS = ["+", "−", "×", "÷", "^", "mod"];

/** Finds where the last operand starts (a number, constant, or a bracketed group with its function name). */
function lastOperandStart(expr: string): number {
  if (!expr) return -1;
  if (expr.endsWith(")")) {
    let depth = 0;
    for (let i = expr.length - 1; i >= 0; i--) {
      if (expr[i] === ")") depth++;
      else if (expr[i] === "(") {
        depth--;
        if (depth === 0) {
          let j = i;
          while (j > 0 && /[a-z0-9√∛]/i.test(expr[j - 1])) j--;
          return j;
        }
      }
    }
    return 0;
  }
  const m = expr.match(/(\d+\.?\d*(E-?\d+)?|π|e|Ans)[!%]*$/);
  return m ? expr.length - m[0].length : -1;
}

function Key({
  label,
  onClick,
  kind = "num",
  className,
  title,
  active,
}: {
  label: React.ReactNode;
  onClick: () => void;
  kind?: "num" | "op" | "fn" | "eq" | "mem";
  className?: string;
  title?: string;
  active?: boolean;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      title={title}
      className={cn(
        "h-14 cursor-pointer rounded-2xl text-[17px] font-semibold transition-colors duration-150 select-none sm:h-[3.6rem]",
        kind === "num" && "bg-white/90 text-ink-900 shadow-[0_2px_0_rgb(67_10_20/0.06)] hover:bg-white",
        kind === "op" && "bg-maroon-100/80 text-maroon-800 hover:bg-maroon-100",
        kind === "fn" && "bg-beige-200/70 text-[15px] text-ink-800 hover:bg-beige-200",
        kind === "mem" && "h-10 bg-transparent text-[13px] text-ink-600 hover:bg-maroon-900/6 sm:h-10",
        kind === "eq" && "bg-gradient-to-br from-maroon-500 to-maroon-800 text-2xl text-white shadow-glow hover:brightness-110",
        active && "bg-maroon-700 text-beige-50 hover:bg-maroon-700",
        className,
      )}
    >
      {label}
    </motion.button>
  );
}

export function CalculatorTool() {
  const [mode, setMode] = useState<Mode>("standard");
  const [angle, setAngle] = useState<AngleMode>("deg");
  const [second, setSecond] = useState(false);
  const [expr, setExpr] = useState("");
  const [shown, setShown] = useState<{ expr: string; result: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ans, setAns] = useState(0);
  const [memory, setMemory] = useState<number | null>(null);
  const [history, setHistory] = useState<Entry[]>([]);

  useEffect(() => {
    try {
      const h = localStorage.getItem("calc:history");
      const m = localStorage.getItem("calc:mode");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore from localStorage after mount
      if (h) setHistory(JSON.parse(h));
      if (m === "scientific" || m === "standard") setMode(m);
    } catch {}
  }, []);

  const preview = useMemo(() => {
    if (!expr || shown) return "";
    try {
      const v = evaluate(expr, angle, ans);
      return formatNumber(v);
    } catch {
      return "";
    }
  }, [expr, angle, ans, shown]);

  const current = (): number => {
    if (shown) return ans;
    try {
      return evaluate(expr || "0", angle, ans);
    } catch {
      return 0;
    }
  };

  /** After "=", digits start a new calculation while operators continue from the answer. */
  const base = (continuing: boolean) => {
    if (!shown) return expr;
    setShown(null);
    return continuing ? "Ans" : "";
  };

  const input = useCallback(
    (s: string) => {
      setError(null);
      const isOp = OPS.includes(s) || s === "!" || s === "%";
      let e = shown ? (isOp ? "Ans" : "") : expr;
      if (shown) setShown(null);
      if (OPS.includes(s)) {
        if (!e && s !== "−") e = "0";
        // Replace a trailing operator instead of stacking two (but allow a minus sign after one).
        const trailing = OPS.find((o) => e.trimEnd().endsWith(o));
        if (trailing && !(s === "−" && trailing !== "−")) e = e.trimEnd().slice(0, -trailing.length).trimEnd();
        e += s === "mod" ? " mod " : s;
      } else if (s === ".") {
        const m = e.match(/(\d+\.?\d*)$/);
        if (!m?.[1].includes(".")) e += m ? "." : "0.";
      } else e += s;
      setExpr(e);
    },
    [shown, expr],
  );

  const wrap = (fn: (operand: string) => string) => {
    setError(null);
    let e = base(true);
    if (!e) e = formatNumber(ans).replace(/,/g, "") === "0" ? "0" : "Ans";
    const start = lastOperandStart(e);
    if (start < 0) return setExpr(e + fn("0"));
    setExpr(e.slice(0, start) + fn(e.slice(start)));
  };

  const negate = () => {
    setError(null);
    let e = base(true) || "Ans";
    const start = lastOperandStart(e);
    if (start < 0) return setExpr(e + "(−");
    const operand = e.slice(start);
    const m = operand.match(/^\(−(.*)\)$/);
    e = e.slice(0, start) + (m ? m[1] : `(−${operand})`);
    setExpr(e);
  };

  const backspace = useCallback(() => {
    setError(null);
    if (shown) {
      setShown(null);
      setExpr("");
      return;
    }
    setExpr((e) => {
      for (const t of [" mod ", "asinh(", "acosh(", "atanh(", "sinh(", "cosh(", "tanh(", "asin(", "acos(", "atan(", "sin(", "cos(", "tan(", "log2(", "log(", "ln(", "abs(", "exp(", "Ans"]) {
        if (e.endsWith(t)) return e.slice(0, -t.length);
      }
      return e.slice(0, -1);
    });
  }, [shown]);

  const clearAll = useCallback(() => {
    setExpr("");
    setShown(null);
    setError(null);
  }, []);

  const equals = useCallback(() => {
    if (!expr || shown) return;
    try {
      const v = evaluate(expr, angle, ans);
      const result = formatNumber(v);
      setAns(v);
      setShown({ expr, result });
      setHistory((h) => {
        const next = [{ expr, result }, ...h].slice(0, 50);
        try {
          localStorage.setItem("calc:history", JSON.stringify(next));
        } catch {}
        return next;
      });
    } catch (e) {
      setError(e instanceof CalcError ? e.message : "Invalid expression");
    }
  }, [expr, shown, angle, ans]);

  // Keyboard support.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
      const k = e.key;
      const map: Record<string, string> = { "*": "×", x: "×", "/": "÷", "-": "−", "+": "+", "^": "^", "(": "(", ")": ")", "!": "!", "%": "%", ".": ".", ",": ".", p: "π" };
      if (/^\d$/.test(k)) input(k);
      else if (map[k]) input(map[k]);
      else if (k === "Enter" || k === "=") equals();
      else if (k === "Backspace") backspace();
      else if (k === "Escape" || k === "Delete") clearAll();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [input, equals, backspace, clearAll]);

  const setModeSaved = (m: Mode) => {
    setMode(m);
    try {
      localStorage.setItem("calc:mode", m);
    } catch {}
  };

  const fnKey = (name: string, label: React.ReactNode, title?: string) => <Key kind="fn" label={label} title={title} onClick={() => input(`${name}(`)} />;

  const display = shown ? shown.result : expr ? expr : "0";

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={Calculator}
        title="Calculator"
        subtitle="Standard and scientific — type with your keyboard too"
        actions={
          <div className="flex rounded-2xl border border-maroon-900/10 bg-white/70 p-1">
            {(["standard", "scientific"] as Mode[]).map((m) => (
              <button key={m} onClick={() => setModeSaved(m)} className={cn("relative cursor-pointer rounded-xl px-4 py-1.5 text-[13px] font-bold capitalize", mode === m ? "text-beige-50" : "text-ink-600")}>
                {mode === m && <motion.span layoutId="calc-mode" className="absolute inset-0 rounded-xl bg-maroon-700" />}
                <span className="relative">{m}</span>
              </button>
            ))}
          </div>
        }
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_300px]">
        <motion.div layout className={cn("mx-auto w-full rounded-[32px] border border-maroon-900/10 bg-beige-50/90 p-4 shadow-soft sm:p-5", mode === "standard" ? "max-w-[440px]" : "max-w-[820px]")}>
          {/* Display */}
          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-ink-950 via-ink-900 to-maroon-950 px-5 pt-4 pb-5 text-right shadow-inner">
            <div className="flex items-center justify-between text-[11.5px] font-bold tracking-[0.14em] text-beige-300/50 uppercase">
              <span>{mode === "scientific" ? angle.toUpperCase() : "Standard"}</span>
              <span>{memory !== null ? `M = ${formatNumber(memory)}` : ""}</span>
            </div>
            <p className="mt-2 min-h-6 truncate font-mono text-[15px] text-beige-300/70">{shown ? `${shown.expr} =` : error ? "" : preview ? `= ${preview}` : " "}</p>
            <AnimatePresence mode="popLayout">
              <motion.p
                key={shown ? "r" + shown.result : "e"}
                initial={shown ? { opacity: 0, y: 14 } : false}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "mt-1 font-display font-semibold break-all text-beige-50",
                  display.length > 22 ? "text-2xl" : display.length > 14 ? "text-4xl" : "text-5xl",
                )}
              >
                {display}
              </motion.p>
            </AnimatePresence>
            {error && <p className="mt-1 text-[13px] font-semibold text-maroon-300">{error}</p>}
          </div>

          {/* Memory */}
          <div className="mt-3 grid grid-cols-4 gap-1">
            <Key kind="mem" label="MC" title="Memory clear" onClick={() => setMemory(null)} />
            <Key kind="mem" label="MR" title="Memory recall" onClick={() => memory !== null && input(formatNumber(memory).replace(/,/g, ""))} />
            <Key kind="mem" label="M+" title="Add to memory" onClick={() => setMemory((m) => (m ?? 0) + current())} />
            <Key kind="mem" label="M−" title="Subtract from memory" onClick={() => setMemory((m) => (m ?? 0) - current())} />
          </div>

          <div className={cn("mt-2 grid gap-3", mode === "scientific" && "md:grid-cols-[1.25fr_1fr]")}>
            {mode === "scientific" && (
              <div className="grid grid-cols-5 gap-2">
                <Key kind="fn" label="2nd" active={second} onClick={() => setSecond((s) => !s)} />
                <Key kind="fn" label={angle === "deg" ? "DEG" : "RAD"} title="Switch degrees / radians" onClick={() => setAngle((a) => (a === "deg" ? "rad" : "deg"))} />
                {second ? fnKey("asin", <>sin⁻¹</>) : fnKey("sin", "sin")}
                {second ? fnKey("acos", <>cos⁻¹</>) : fnKey("cos", "cos")}
                {second ? fnKey("atan", <>tan⁻¹</>) : fnKey("tan", "tan")}

                <Key kind="fn" label={<>xʸ</>} onClick={() => input("^")} />
                {second ? fnKey("log2", <>log₂</>) : fnKey("log", "log")}
                {second ? <Key kind="fn" label={<>eˣ</>} onClick={() => input("e^(")} /> : fnKey("ln", "ln")}
                <Key kind="fn" label="(" onClick={() => input("(")} />
                <Key kind="fn" label=")" onClick={() => input(")")} />

                {second ? fnKey("sinh", "sinh") : <Key kind="fn" label="√x" onClick={() => input("√(")} />}
                {second ? fnKey("cosh", "cosh") : <Key kind="fn" label={<>x²</>} onClick={() => wrap((o) => `(${o})^2`)} />}
                {second ? fnKey("tanh", "tanh") : <Key kind="fn" label={<>x³</>} onClick={() => wrap((o) => `(${o})^3`)} />}
                <Key kind="fn" label="n!" onClick={() => input("!")} />
                <Key kind="fn" label="π" onClick={() => input("π")} />

                <Key kind="fn" label="e" onClick={() => input("e")} />
                <Key kind="fn" label={<>10ˣ</>} onClick={() => input("10^(")} />
                <Key kind="fn" label="∛x" onClick={() => input("∛(")} />
                <Key kind="fn" label="|x|" onClick={() => input("abs(")} />
                <Key kind="fn" label="mod" onClick={() => input("mod")} />

                {second ? fnKey("asinh", <>sinh⁻¹</>) : <Key kind="fn" label="1/x" onClick={() => wrap((o) => `inv(${o})`)} />}
                {second ? fnKey("acosh", <>cosh⁻¹</>) : <Key kind="fn" label={<>ʸ√x</>} title="y-th root: type x^(1÷y)" onClick={() => input("^(1÷")} />}
                {second ? fnKey("atanh", <>tanh⁻¹</>) : <Key kind="fn" label="EXP" title="×10 to the power" onClick={() => input("E")} />}
                <Key kind="fn" label="Ans" onClick={() => input("Ans")} />
                <Key kind="fn" label="%" onClick={() => input("%")} />
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              {mode === "standard" ? (
                <>
                  <Key kind="fn" label="%" onClick={() => input("%")} />
                  <Key kind="fn" label="CE" title="Clear entry" onClick={backspace} />
                  <Key kind="fn" label="C" onClick={clearAll} />
                  <Key kind="fn" label={<Delete className="mx-auto size-5" />} title="Backspace" onClick={backspace} />
                  <Key kind="fn" label="¹⁄ₓ" onClick={() => wrap((o) => `inv(${o})`)} />
                  <Key kind="fn" label="x²" onClick={() => wrap((o) => `(${o})^2`)} />
                  <Key kind="fn" label="√x" onClick={() => wrap((o) => `√(${o})`)} />
                  <Key kind="op" label="÷" onClick={() => input("÷")} />
                </>
              ) : (
                <>
                  <Key kind="fn" label="C" onClick={clearAll} />
                  <Key kind="fn" label={<Delete className="mx-auto size-5" />} title="Backspace" onClick={backspace} />
                  <Key kind="fn" label="±" onClick={negate} />
                  <Key kind="op" label="÷" onClick={() => input("÷")} />
                </>
              )}
              {["7", "8", "9"].map((d) => (
                <Key key={d} label={d} onClick={() => input(d)} />
              ))}
              <Key kind="op" label="×" onClick={() => input("×")} />
              {["4", "5", "6"].map((d) => (
                <Key key={d} label={d} onClick={() => input(d)} />
              ))}
              <Key kind="op" label="−" onClick={() => input("−")} />
              {["1", "2", "3"].map((d) => (
                <Key key={d} label={d} onClick={() => input(d)} />
              ))}
              <Key kind="op" label="+" onClick={() => input("+")} />
              {mode === "standard" ? <Key label="±" onClick={negate} /> : <Key label="Ans" kind="fn" onClick={() => input("Ans")} />}
              <Key label="0" onClick={() => input("0")} />
              <Key label="." onClick={() => input(".")} />
              <Key kind="eq" label="=" onClick={equals} />
            </div>
          </div>
        </motion.div>

        <aside className="rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-[12px] font-bold tracking-[0.14em] text-ink-600 uppercase">
              <History className="size-3.5" /> History
            </p>
            {history.length > 0 && (
              <button
                onClick={() => {
                  setHistory([]);
                  try {
                    localStorage.removeItem("calc:history");
                  } catch {}
                }}
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-500 hover:bg-maroon-900/6"
                aria-label="Clear history"
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="mt-6 text-center text-[13px] text-ink-500">Your calculations appear here. Tap one to reuse it.</p>
          ) : (
            <ul className="scroll-thin mt-3 max-h-[480px] space-y-1 overflow-y-auto">
              {history.map((h, i) => (
                <li key={i}>
                  <button
                    onClick={() => {
                      setShown(null);
                      setError(null);
                      setExpr(h.expr);
                    }}
                    className="w-full cursor-pointer rounded-xl px-3 py-2 text-right transition hover:bg-maroon-700/[0.06]"
                  >
                    <p className="truncate font-mono text-[12.5px] text-ink-500">{h.expr} =</p>
                    <p className="font-display text-lg font-semibold text-maroon-900">{h.result}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 border-t border-maroon-900/8 pt-3 text-[11.5px] leading-relaxed text-ink-500">
            Keyboard: digits, + − * / ^ ( ) ! %, Enter for =, Backspace, Esc to clear, P for π.
          </p>
        </aside>
      </div>
    </div>
  );
}
