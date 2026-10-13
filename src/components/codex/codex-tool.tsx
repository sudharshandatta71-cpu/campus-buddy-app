"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Cloud,
  CloudOff,
  Download,
  FilePlus2,
  FileCode2,
  Folder,
  FolderOpen,
  FolderPlus,
  Loader2,
  Pencil,
  Play,
  SquareTerminal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CodeEditor } from "@/components/code/code-editor";
import { createClient } from "@/lib/supabase/client";
import { LANGUAGES, LANGUAGE_BY_ID, languageForFile } from "@/lib/exec/languages";
import { cn, downloadText } from "@/lib/utils";

type Node = {
  id: string;
  parent_id: string | null;
  kind: "folder" | "file";
  name: string;
  language: string | null;
  content: string;
  stdin: string;
  updated_at: string;
};
type RunOut = { status: string; stdout: string; stderr: string; compileOutput: string; ms: number; exitCode: number | null };
type Draft = { mode: "file" | "folder" | "rename"; parent: string | null; target?: string; name: string; language: string };

const STATUS_TEXT: Record<string, string> = {
  ok: "Finished",
  compile_error: "Compilation error",
  runtime_error: "Runtime error",
  time_limit: "Time limit exceeded",
  unavailable: "Runner busy",
};

function sortNodes(a: Node, b: Node) {
  if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
  return a.name.localeCompare(b.name, undefined, { numeric: true });
}

export function CodexTool() {
  const supabase = useMemo(() => createClient(), []);
  const [nodes, setNodes] = useState<Node[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [tabs, setTabs] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState<"saved" | "saving" | "error">("saved");
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<RunOut | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const pending = useRef(new Map<string, Partial<Node>>());
  const uploadRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const byId = useMemo(() => new Map((nodes ?? []).map((n) => [n.id, n])), [nodes]);
  const file = active ? byId.get(active) : undefined;
  const lang = file ? LANGUAGE_BY_ID[file.language ?? ""] ?? languageForFile(file.name) ?? LANGUAGE_BY_ID.python : undefined;

  // ── Load (and create a starter project the first time) ──
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.from("codex_nodes").select("id, parent_id, kind, name, language, content, stdin, updated_at").order("name");
      if (error) {
        setLoadError("Couldn't load your files. Please refresh.");
        return;
      }
      let list = (data ?? []) as Node[];
      if (!list.length) {
        const { data: folder } = await supabase.from("codex_nodes").insert({ kind: "folder", name: "My Programs" }).select().single();
        const { data: hello } = await supabase
          .from("codex_nodes")
          .insert({
            kind: "file",
            name: "hello.py",
            language: "python",
            parent_id: folder?.id ?? null,
            content: 'name = input("What is your name? ")\nprint(f"Hello, {name}! Welcome to Codex.")\n\n# Type your input in the Input box, then press Run (Ctrl+Enter).\n',
            stdin: "Campus Buddy",
          })
          .select()
          .single();
        list = [folder, hello].filter(Boolean) as Node[];
      }
      setNodes(list);
      const firstFile = list.find((n) => n.kind === "file");
      setExpanded(new Set(list.filter((n) => n.kind === "folder").map((n) => n.id)));
      if (firstFile) {
        setTabs([firstFile.id]);
        setActive(firstFile.id);
        setSelected(firstFile.id);
      }
    })();
  }, [supabase]);

  // ── Autosave (debounced) ──
  const flush = useCallback(async () => {
    const entries = [...pending.current.entries()];
    pending.current.clear();
    if (!entries.length) return;
    setSaving("saving");
    const results = await Promise.all(entries.map(([id, patch]) => supabase.from("codex_nodes").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id)));
    setSaving(results.some((r) => r.error) ? "error" : "saved");
  }, [supabase]);

  const patch = useCallback(
    (id: string, p: Partial<Node>) => {
      setNodes((ns) => ns?.map((n) => (n.id === id ? { ...n, ...p } : n)) ?? ns);
      pending.current.set(id, { ...(pending.current.get(id) ?? {}), ...p });
      setSaving("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 700);
    },
    [flush],
  );

  useEffect(() => {
    const save = () => void flush();
    window.addEventListener("beforeunload", save);
    return () => {
      window.removeEventListener("beforeunload", save);
      void flush();
    };
  }, [flush]);

  // ── Tree actions ──
  const parentFor = (id: string | null) => {
    if (!id) return null;
    const n = byId.get(id);
    return n?.kind === "folder" ? n.id : n?.parent_id ?? null;
  };

  const openFile = (id: string) => {
    setSelected(id);
    setTabs((t) => (t.includes(id) ? t : [...t, id]));
    setActive(id);
    setOutput(null);
    setRunError(null);
  };

  const closeTab = (id: string) => {
    setTabs((t) => {
      const next = t.filter((x) => x !== id);
      if (active === id) setActive(next[next.length - 1] ?? null);
      return next;
    });
  };

  const submitDraft = async () => {
    if (!draft) return;
    let name = draft.name.trim().replace(/[\\/]/g, "-");
    if (!name) return setDraft(null);
    if (draft.mode === "rename" && draft.target) {
      const n = byId.get(draft.target);
      const language = n?.kind === "file" ? languageForFile(name)?.id ?? n.language : null;
      patch(draft.target, { name, ...(n?.kind === "file" ? { language } : {}) });
      setDraft(null);
      return;
    }
    if (draft.mode === "file") {
      const l = LANGUAGE_BY_ID[draft.language];
      if (!languageForFile(name)) name = `${name}.${l.ext}`;
    }
    const language = draft.mode === "file" ? languageForFile(name)?.id ?? draft.language : null;
    const row = {
      kind: draft.mode as "file" | "folder",
      name,
      parent_id: draft.parent,
      language,
      content: draft.mode === "file" ? LANGUAGE_BY_ID[language ?? "python"]?.template ?? "" : "",
    };
    setDraft(null);
    const { data, error } = await supabase.from("codex_nodes").insert(row).select().single();
    if (error || !data) {
      setSaving("error");
      return;
    }
    setNodes((ns) => [...(ns ?? []), data as Node]);
    if (draft.parent) setExpanded((e) => new Set(e).add(draft.parent!));
    if (row.kind === "folder") {
      setExpanded((e) => new Set(e).add((data as Node).id));
      setSelected((data as Node).id);
    } else openFile((data as Node).id);
  };

  const remove = async (id: string) => {
    const n = byId.get(id);
    if (!n) return;
    const ok = window.confirm(n.kind === "folder" ? `Delete the folder “${n.name}” and everything inside it?` : `Delete “${n.name}”?`);
    if (!ok) return;
    const gone = new Set<string>([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const x of nodes ?? []) if (x.parent_id && gone.has(x.parent_id) && !gone.has(x.id)) {
        gone.add(x.id);
        grew = true;
      }
    }
    const { error } = await supabase.from("codex_nodes").delete().eq("id", id);
    if (error) return setSaving("error");
    setNodes((ns) => ns?.filter((x) => !gone.has(x.id)) ?? ns);
    setTabs((t) => t.filter((x) => !gone.has(x)));
    if (active && gone.has(active)) setActive(tabs.find((t) => !gone.has(t)) ?? null);
  };

  // ── Run ──
  const run = useCallback(async () => {
    if (!file || !lang || running) return;
    setRunning(true);
    setRunError(null);
    void flush();
    try {
      const res = await fetch("/api/exec", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: lang.id, code: file.content, stdin: file.stdin }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't run your code.");
      setOutput(data);
    } catch (e) {
      setRunError(e instanceof Error ? e.message : "Couldn't run your code.");
    } finally {
      setRunning(false);
    }
  }, [file, lang, running, flush]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void run();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flush();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, flush]);

  /** Imports code files from the computer into the selected folder. */
  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const parent = parentFor(selected);
    const rows = [];
    for (const f of [...files].slice(0, 20)) {
      if (f.size > 200_000) continue;
      const content = await f.text();
      const l = languageForFile(f.name);
      rows.push({ kind: "file" as const, name: f.name.slice(0, 120), parent_id: parent, language: l?.id ?? "python", content });
    }
    if (!rows.length) return;
    setSaving("saving");
    const { data, error } = await supabase.from("codex_nodes").insert(rows).select();
    setSaving(error ? "error" : "saved");
    if (!data?.length) return;
    setNodes((ns) => [...(ns ?? []), ...(data as Node[])]);
    if (parent) setExpanded((e) => new Set(e).add(parent));
    openFile((data as Node[])[0].id);
  };

  const startDraft = (mode: Draft["mode"], target?: string) => {
    const t = target ? byId.get(target) : undefined;
    setDraft({
      mode,
      parent: mode === "rename" ? t?.parent_id ?? null : parentFor(selected),
      target,
      name: mode === "rename" ? t?.name ?? "" : "",
      language: lang?.id ?? "python",
    });
  };

  const draftRow = (depth: number) =>
    draft ? (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitDraft();
        }}
        className="flex items-center gap-1.5 py-1 pr-2"
        style={{ paddingLeft: 10 + depth * 14 }}
      >
        {draft.mode === "folder" ? <Folder className="size-4 shrink-0 text-gold-400" /> : <FileCode2 className="size-4 shrink-0 text-beige-300/70" />}
        <input
          autoFocus
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
          onBlur={() => setTimeout(() => setDraft((d) => (d && !d.name.trim() ? null : d)), 120)}
          placeholder={draft.mode === "folder" ? "folder name" : "file name, e.g. main.cpp"}
          className="h-7 min-w-0 flex-1 rounded-md border border-gold-400/60 bg-ink-950 px-2 text-[12.5px] text-beige-50 outline-none"
        />
        {draft.mode === "file" && !languageForFile(draft.name) && (
          <select
            value={draft.language}
            onChange={(e) => setDraft({ ...draft, language: e.target.value })}
            className="h-7 w-24 rounded-md border border-white/10 bg-ink-950 text-[11.5px] text-beige-100"
            aria-label="Language"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        )}
        <button type="submit" className="grid size-7 cursor-pointer place-items-center rounded-md bg-maroon-600 text-white" aria-label="Create">
          <Check className="size-3.5" />
        </button>
      </form>
    ) : null;

  const renderTree = (parent: string | null, depth: number): React.ReactNode => {
    const kids = (nodes ?? []).filter((n) => n.parent_id === parent).sort(sortNodes);
    return (
      <>
        {draft && draft.mode !== "rename" && draft.parent === parent && draftRow(depth)}
        {kids.map((n) => {
          const open = expanded.has(n.id);
          if (draft?.mode === "rename" && draft.target === n.id) return <div key={n.id}>{draftRow(depth)}</div>;
          return (
            <div key={n.id}>
              <div
                role="treeitem"
                aria-selected={selected === n.id}
                onClick={() => {
                  setSelected(n.id);
                  if (n.kind === "folder") setExpanded((e) => {
                    const next = new Set(e);
                    if (next.has(n.id)) next.delete(n.id);
                    else next.add(n.id);
                    return next;
                  });
                  else openFile(n.id);
                }}
                onDoubleClick={() => startDraft("rename", n.id)}
                className={cn(
                  "group flex cursor-pointer items-center gap-1.5 py-[5px] pr-1.5 text-[13px] transition",
                  selected === n.id ? "bg-maroon-700/45 text-beige-50" : "text-beige-200/85 hover:bg-white/[0.06]",
                )}
                style={{ paddingLeft: 10 + depth * 14 }}
              >
                {n.kind === "folder" ? (
                  <>
                    {open ? <ChevronDown className="size-3.5 shrink-0 opacity-60" /> : <ChevronRight className="size-3.5 shrink-0 opacity-60" />}
                    {open ? <FolderOpen className="size-4 shrink-0 text-gold-400" /> : <Folder className="size-4 shrink-0 text-gold-400" />}
                  </>
                ) : (
                  <>
                    <span className="w-3.5" />
                    <FileCode2 className="size-4 shrink-0 text-maroon-300" />
                  </>
                )}
                <span className="min-w-0 flex-1 truncate">{n.name}</span>
                <span className="hidden gap-0.5 group-hover:flex">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startDraft("rename", n.id);
                    }}
                    className="grid size-6 cursor-pointer place-items-center rounded text-beige-300/70 hover:bg-white/10 hover:text-beige-50"
                    aria-label={`Rename ${n.name}`}
                  >
                    <Pencil className="size-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void remove(n.id);
                    }}
                    className="grid size-6 cursor-pointer place-items-center rounded text-beige-300/70 hover:bg-white/10 hover:text-maroon-300"
                    aria-label={`Delete ${n.name}`}
                  >
                    <Trash2 className="size-3" />
                  </button>
                </span>
              </div>
              {n.kind === "folder" && open && renderTree(n.id, depth + 1)}
            </div>
          );
        })}
      </>
    );
  };

  if (loadError) {
    return (
      <p className="flex items-center gap-2 p-10 text-maroon-700">
        <CircleAlert className="size-5" /> {loadError}
      </p>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col p-3 max-lg:h-auto sm:p-4">
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-[22px] border border-maroon-900/20 bg-ink-950 shadow-soft max-lg:flex-col">
        {/* Explorer */}
        <aside className="flex w-full shrink-0 flex-col border-white/8 bg-[#170c09] lg:w-64 lg:border-r max-lg:max-h-64">
          <div className="flex items-center gap-1 px-3 py-2.5">
            <p className="flex-1 text-[11px] font-bold tracking-[0.18em] text-beige-300/60 uppercase">Explorer</p>
            <button onClick={() => startDraft("file")} className="grid size-7 cursor-pointer place-items-center rounded-md text-beige-300/70 hover:bg-white/10 hover:text-beige-50" title="New file" aria-label="New file">
              <FilePlus2 className="size-4" />
            </button>
            <button onClick={() => startDraft("folder")} className="grid size-7 cursor-pointer place-items-center rounded-md text-beige-300/70 hover:bg-white/10 hover:text-beige-50" title="New folder" aria-label="New folder">
              <FolderPlus className="size-4" />
            </button>
            <button onClick={() => uploadRef.current?.click()} className="grid size-7 cursor-pointer place-items-center rounded-md text-beige-300/70 hover:bg-white/10 hover:text-beige-50" title="Upload code files" aria-label="Upload code files">
              <Upload className="size-4" />
            </button>
            <input
              ref={uploadRef}
              type="file"
              multiple
              hidden
              accept=".py,.cpp,.cc,.c,.h,.java,.js,.ts,.cs,.go,.rs,.rb,.php,.pl,.lua,.r,.jl,.hs,.d,.zig,.nim,.pas,.groovy,.sh,.sql,.txt"
              onChange={(e) => {
                void importFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          <div
            role="tree"
            className="scroll-thin min-h-0 flex-1 overflow-y-auto pb-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
            {nodes === null ? (
              <p className="flex items-center gap-2 px-4 py-3 text-[12.5px] text-beige-300/60">
                <Loader2 className="size-3.5 animate-spin" /> Loading files…
              </p>
            ) : (
              renderTree(null, 0)
            )}
          </div>
          <p className="border-t border-white/8 px-3 py-2 text-[11px] text-beige-300/45">Double-click to rename · files save to your account</p>
        </aside>

        {/* Editor area */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Tabs + toolbar */}
          <div className="flex items-stretch border-b border-white/8 bg-[#1f120e]">
            <div className="scroll-thin flex min-w-0 flex-1 overflow-x-auto">
              {tabs.map((id) => {
                const n = byId.get(id);
                if (!n) return null;
                return (
                  <div
                    key={id}
                    onClick={() => openFile(id)}
                    className={cn(
                      "group flex shrink-0 cursor-pointer items-center gap-2 border-r border-white/6 px-3.5 py-2 text-[12.5px]",
                      active === id ? "bg-ink-950 text-beige-50 shadow-[inset_0_2px_0_var(--color-gold-400)]" : "text-beige-300/60 hover:text-beige-100",
                    )}
                  >
                    <FileCode2 className="size-3.5 text-maroon-300" /> {n.name}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(id);
                      }}
                      className="grid size-5 cursor-pointer place-items-center rounded opacity-50 hover:bg-white/10 hover:opacity-100"
                      aria-label={`Close ${n.name}`}
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            {file && lang && (
              <div className="flex shrink-0 items-center gap-2 px-2.5">
                <select
                  value={lang.id}
                  onChange={(e) => {
                    const l = LANGUAGE_BY_ID[e.target.value];
                    const base = file.name.replace(/\.[^.]+$/, "");
                    patch(file.id, { language: l.id, name: `${base}.${l.ext}`, ...(file.content.trim() ? {} : { content: l.template }) });
                  }}
                  className="h-8 cursor-pointer rounded-lg border border-white/10 bg-white/[0.06] px-2 text-[12.5px] font-semibold text-beige-100 outline-none"
                  aria-label="Programming language"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id} className="bg-ink-900">
                      {l.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => downloadText(file.name, file.content)}
                  className="grid size-8 cursor-pointer place-items-center rounded-lg text-beige-300/70 hover:bg-white/10 hover:text-beige-50"
                  title="Download file"
                  aria-label="Download file"
                >
                  <Download className="size-4" />
                </button>
                <button
                  onClick={run}
                  disabled={running}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-700 px-3.5 text-[12.5px] font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                  title="Run (Ctrl+Enter)"
                >
                  {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Run
                </button>
              </div>
            )}
          </div>

          {file && lang ? (
            <div className="grid min-h-0 flex-1 xl:grid-cols-[minmax(0,1fr)_360px]">
              <CodeEditor
                key={file.id}
                value={file.content}
                onChange={(v) => patch(file.id, { content: v })}
                language={lang.monaco}
                path={`codex/${file.id}/${file.name}`}
                className="min-h-[360px]"
                onMount={(editor) => {
                  editor.onDidChangeCursorPosition((e) => setCursor({ line: e.position.lineNumber, col: e.position.column }));
                }}
              />
              {/* Input / Output */}
              <div className="flex min-h-0 flex-col border-white/8 xl:border-l max-xl:border-t">
                <div className="flex min-h-0 flex-1 flex-col">
                  <p className="flex items-center gap-1.5 border-b border-white/8 px-3 py-2 text-[11px] font-bold tracking-[0.16em] text-beige-300/60 uppercase">Input (stdin)</p>
                  <textarea
                    value={file.stdin}
                    onChange={(e) => patch(file.id, { stdin: e.target.value })}
                    spellCheck={false}
                    placeholder="Type the input your program reads…"
                    className="min-h-28 flex-1 resize-none bg-transparent p-3 font-mono text-[13px] text-beige-100 outline-none placeholder:text-beige-300/30"
                  />
                </div>
                <div className="flex min-h-0 flex-[1.4] flex-col border-t border-white/8">
                  <div className="flex items-center gap-2 border-b border-white/8 px-3 py-2">
                    <SquareTerminal className="size-3.5 text-beige-300/60" />
                    <p className="flex-1 text-[11px] font-bold tracking-[0.16em] text-beige-300/60 uppercase">Output</p>
                    {output && (
                      <span className={cn("text-[11.5px] font-bold", output.status === "ok" ? "text-emerald-400" : "text-maroon-300")}>
                        {STATUS_TEXT[output.status] ?? output.status} · {output.ms} ms
                      </span>
                    )}
                  </div>
                  <div className="scroll-thin min-h-36 flex-1 overflow-auto p-3 font-mono text-[13px]">
                    {running ? (
                      <p className="flex items-center gap-2 text-beige-300/70">
                        <Loader2 className="size-3.5 animate-spin" /> Compiling and running…
                      </p>
                    ) : runError ? (
                      <p className="text-maroon-300">{runError}</p>
                    ) : output ? (
                      <>
                        {output.compileOutput && <pre className="mb-2 whitespace-pre-wrap text-gold-300/90">{output.compileOutput}</pre>}
                        {output.stdout && <pre className="whitespace-pre-wrap text-beige-50">{output.stdout}</pre>}
                        {output.stderr && <pre className="mt-1 whitespace-pre-wrap text-maroon-300">{output.stderr}</pre>}
                        {!output.stdout && !output.stderr && !output.compileOutput && <p className="text-beige-300/50">(no output)</p>}
                      </>
                    ) : (
                      <p className="text-beige-300/40">Press Run (Ctrl+Enter) to see your program&apos;s output here.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid flex-1 place-items-center p-10 text-center">
              <div>
                <FileCode2 className="mx-auto size-10 text-beige-300/30" />
                <p className="mt-3 text-[14px] text-beige-200/70">Open a file from the explorer, or create a new one.</p>
                <button onClick={() => startDraft("file")} className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-maroon-600 px-4 py-2 text-[13px] font-bold text-white">
                  <FilePlus2 className="size-4" /> New file
                </button>
              </div>
            </div>
          )}

          {/* Status bar */}
          <div className="flex items-center gap-4 bg-maroon-800 px-3 py-1 text-[11.5px] text-beige-100">
            <span className="inline-flex items-center gap-1.5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={saving} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1.5">
                  {saving === "saving" ? <Loader2 className="size-3 animate-spin" /> : saving === "error" ? <CloudOff className="size-3" /> : <Cloud className="size-3" />}
                  {saving === "saving" ? "Saving…" : saving === "error" ? "Not saved — check your connection" : "All changes saved"}
                </motion.span>
              </AnimatePresence>
            </span>
            {file && lang && (
              <>
                <span className="ml-auto">
                  Ln {cursor.line}, Col {cursor.col}
                </span>
                <span>{lang.label}</span>
                <span>UTF-8</span>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
