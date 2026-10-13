"use client";

import Editor, { type OnMount } from "@monaco-editor/react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Maroon-tinted dark theme shared by the Arena, Codex and pair programming. */
const defineTheme: OnMount = (_editor, monaco) => {
  monaco.editor.defineTheme("campus-night", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "a8917f", fontStyle: "italic" },
      { token: "keyword", foreground: "f2b8c0" },
      { token: "string", foreground: "f0d49a" },
      { token: "number", foreground: "e48795" },
      { token: "type", foreground: "e2b86a" },
      { token: "function", foreground: "fae0e3" },
    ],
    colors: {
      "editor.background": "#1d100c",
      "editor.foreground": "#f3e7d2",
      "editorLineNumber.foreground": "#6f5749",
      "editorLineNumber.activeForeground": "#e2b86a",
      "editor.lineHighlightBackground": "#2b1b16",
      "editor.selectionBackground": "#7a152688",
      "editorCursor.foreground": "#e2b86a",
      "editorIndentGuide.background1": "#3e2a22",
      "editorWidget.background": "#2b1b16",
      "editorSuggestWidget.selectedBackground": "#5e0f1c",
      "scrollbarSlider.background": "#56403466",
    },
  });
  monaco.editor.setTheme("campus-night");
};

export function CodeEditor({
  value,
  onChange,
  language,
  className,
  readOnly,
  onMount,
  path,
  fontSize = 14,
}: {
  value: string;
  onChange?: (v: string) => void;
  language: string;
  className?: string;
  readOnly?: boolean;
  onMount?: OnMount;
  /** A model path keeps separate undo history per file. */
  path?: string;
  fontSize?: number;
}) {
  return (
    <div className={cn("overflow-hidden bg-ink-950", className)}>
      <Editor
        value={value}
        path={path}
        language={language}
        theme="campus-night"
        onChange={(v) => onChange?.(v ?? "")}
        beforeMount={(monaco) => defineTheme(null as never, monaco)}
        onMount={(editor, monaco) => {
          defineTheme(editor, monaco);
          onMount?.(editor, monaco);
        }}
        loading={
          <div className="flex items-center gap-2 text-[13px] text-beige-300/70">
            <Loader2 className="size-4 animate-spin" /> Loading editor…
          </div>
        }
        options={{
          readOnly,
          fontSize,
          fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          cursorBlinking: "smooth",
          cursorSmoothCaretAnimation: "on",
          padding: { top: 14, bottom: 14 },
          tabSize: 4,
          automaticLayout: true,
          bracketPairColorization: { enabled: true },
          renderLineHighlight: "all",
          wordWrap: "off",
          fixedOverflowWidgets: true,
        }}
      />
    </div>
  );
}
