"use client";

import { createContext, memo, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { common } from "lowlight";
import dart from "highlight.js/lib/languages/dart";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import haskell from "highlight.js/lib/languages/haskell";
import julia from "highlight.js/lib/languages/julia";
import latex from "highlight.js/lib/languages/latex";
import matlab from "highlight.js/lib/languages/matlab";
import powershell from "highlight.js/lib/languages/powershell";
import scala from "highlight.js/lib/languages/scala";
import x86asm from "highlight.js/lib/languages/x86asm";
import { marked } from "marked";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Download } from "lucide-react";
import { cn, downloadText } from "@/lib/utils";

const HIGHLIGHT = {
  languages: { ...common, dart, dockerfile, haskell, julia, latex, matlab, powershell, scala, x86asm },
  aliases: { x86asm: ["asm", "nasm", "assembly"], plaintext: ["text", "txt", "output", "console"] },
};

const LANGUAGE_LABELS: Record<string, string> = {
  js: "JavaScript", javascript: "JavaScript", jsx: "JSX", ts: "TypeScript", typescript: "TypeScript", tsx: "TSX",
  py: "Python", python: "Python", java: "Java", c: "C", cpp: "C++", "c++": "C++", cs: "C#", csharp: "C#",
  go: "Go", golang: "Go", rust: "Rust", rs: "Rust", kotlin: "Kotlin", kt: "Kotlin", swift: "Swift", php: "PHP",
  ruby: "Ruby", rb: "Ruby", dart: "Dart", sql: "SQL", r: "R", matlab: "MATLAB", bash: "Bash", sh: "Shell",
  shell: "Shell", zsh: "Shell", powershell: "PowerShell", html: "HTML", xml: "XML", css: "CSS", scss: "SCSS",
  json: "JSON", yaml: "YAML", yml: "YAML", markdown: "Markdown", md: "Markdown", scala: "Scala", perl: "Perl",
  lua: "Lua", haskell: "Haskell", julia: "Julia", asm: "Assembly", x86asm: "Assembly", nasm: "Assembly",
  solidity: "Solidity", sol: "Solidity", text: "Text", plaintext: "Text", txt: "Text", output: "Output",
  console: "Console", dockerfile: "Dockerfile", docker: "Dockerfile", env: ".env", ini: "INI", toml: "TOML",
  graphql: "GraphQL", latex: "LaTeX", diff: "Diff", makefile: "Makefile",
};

const EXTENSIONS: Record<string, string> = {
  python: "py", py: "py", java: "java", c: "c", cpp: "cpp", "c++": "cpp", csharp: "cs", cs: "cs", go: "go",
  rust: "rs", kotlin: "kt", swift: "swift", php: "php", ruby: "rb", dart: "dart", sql: "sql", r: "R",
  matlab: "m", bash: "sh", sh: "sh", shell: "sh", html: "html", css: "css", javascript: "js", js: "js",
  typescript: "ts", ts: "ts", tsx: "tsx", jsx: "jsx", scala: "scala", perl: "pl", lua: "lua", haskell: "hs",
  julia: "jl", x86asm: "asm", asm: "asm", solidity: "sol", json: "json", yaml: "yml", xml: "xml",
  powershell: "ps1", markdown: "md",
};

type MarkdownOptions = { allowDownload?: boolean };
const OptionsContext = createContext<MarkdownOptions>({});

function CodeBlock({ language, children }: { language: string; children: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const { allowDownload } = useContext(OptionsContext);
  const key = language.toLowerCase();
  const label = LANGUAGE_LABELS[key] ?? (language || "Code");
  const ext = EXTENSIONS[key];

  async function copy() {
    const text = ref.current?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="not-prose group/code my-4 overflow-hidden rounded-2xl border border-maroon-950/40 bg-[#1b0a0e] shadow-[0_14px_40px_-18px_rgb(38_4_10/0.75)]">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-white/[0.03] py-1.5 pr-1.5 pl-4">
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-[#ff6b6b]/70" />
            <span className="size-2.5 rounded-full bg-[#f0d49a]/70" />
            <span className="size-2.5 rounded-full bg-[#8fd694]/60" />
          </span>
          <span className="font-mono text-[11.5px] font-semibold tracking-wide text-beige-300/80">{label}</span>
        </div>
        <div className="flex items-center gap-0.5">
          {allowDownload && ext && (
            <button
              onClick={() => downloadText(`main.${ext}`, ref.current?.textContent ?? "")}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold text-beige-300/80 transition hover:bg-white/10 hover:text-white"
              aria-label={`Download as .${ext} file`}
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">.{ext}</span>
            </button>
          )}
          <button
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold text-beige-300/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Copy code"
          >
            <AnimatePresence mode="wait" initial={false}>
              {copied ? (
                <motion.span key="ok" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-flex items-center gap-1.5 text-emerald-300">
                  <Check className="size-3.5" /> Copied
                </motion.span>
              ) : (
                <motion.span key="copy" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-flex items-center gap-1.5">
                  <Copy className="size-3.5" /> Copy
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>
      <pre ref={ref} className="scroll-thin overflow-x-auto p-4 font-mono text-[13px] leading-[1.7]">
        {children}
      </pre>
    </div>
  );
}

const COMPONENTS: Components = {
  pre({ node, children }) {
    const codeEl = node?.children?.[0];
    let language = "";
    if (codeEl && codeEl.type === "element") {
      const classes = (codeEl.properties?.className as string[] | undefined) ?? [];
      language = classes.find((c) => c.startsWith("language-"))?.slice("language-".length) ?? "";
    }
    return <CodeBlock language={language}>{children}</CodeBlock>;
  },
  table({ children }) {
    return (
      <div className="table-wrap">
        <table>{children}</table>
      </div>
    );
  },
  a({ href, children }) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  },
};

const MarkdownBlock = memo(
  function MarkdownBlock({ content, inlineMath }: { content: string; inlineMath: boolean }) {
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: inlineMath }]]}
        rehypePlugins={[
          [rehypeKatex, { throwOnError: false, strict: "ignore" }],
          [rehypeHighlight, HIGHLIGHT],
        ]}
        components={COMPONENTS}
      >
        {content}
      </ReactMarkdown>
    );
  },
  (prev, next) => prev.content === next.content && prev.inlineMath === next.inlineMath,
);

/**
 * Normalises LaTeX delimiters outside code: `\[…\]` and one-line `$$…$$` become
 * display blocks, and `\(…\)` becomes `$…$`.
 */
function normalizeMath(content: string, inlineMath: boolean) {
  return content
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g)
    .map((part, i) => {
      if (i % 2 === 1) return part; // code span or fence
      let out = part
        .replace(/\\\[([\s\S]+?)\\\]/g, (_, m: string) => `\n$$\n${m.trim()}\n$$\n`)
        .replace(/^[ \t]*\$\$([^\n]+?)\$\$[ \t]*$/gm, (_, m: string) => `$$\n${m.trim()}\n$$`);
      if (inlineMath) out = out.replace(/\\\((.+?)\\\)/g, (_, m: string) => `$${m.trim()}$`);
      return out;
    })
    .join("");
}

/**
 * Renders streamed Markdown efficiently: the text is split into top-level blocks
 * and only blocks whose source changed are re-rendered.
 */
export function Markdown({
  content,
  className,
  inlineMath = true,
  allowDownload = false,
}: {
  content: string;
  className?: string;
  inlineMath?: boolean;
  allowDownload?: boolean;
}) {
  const blocks = useMemo(() => {
    const source = normalizeMath(content, inlineMath);
    try {
      return marked.lexer(source).map((t) => t.raw);
    } catch {
      return [source];
    }
  }, [content, inlineMath]);

  const options = useMemo(() => ({ allowDownload }), [allowDownload]);

  return (
    <OptionsContext value={options}>
      <div className={cn("md", className)}>
        {blocks.map((block, i) => (
          <MarkdownBlock key={i} content={block} inlineMath={inlineMath} />
        ))}
      </div>
    </OptionsContext>
  );
}
