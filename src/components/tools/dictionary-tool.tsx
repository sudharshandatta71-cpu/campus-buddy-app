"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookA, BookmarkPlus, BookmarkCheck, CircleAlert, Clock, Copy, Loader2, Search, Sparkles, Volume2, X } from "lucide-react";
import { ToolHeader, Panel } from "@/components/tools/tool-page";
import type { DictEntry } from "@/app/api/dictionary/route";
import { cn } from "@/lib/utils";
import { useIsClient } from "@/lib/hooks";

const WORDS_OF_THE_DAY = [
  "serendipity", "ephemeral", "ubiquitous", "pragmatic", "meticulous", "resilient", "eloquent", "paradigm", "algorithm", "catalyst",
  "empirical", "heuristic", "lucid", "tenacious", "candid", "diligent", "innovate", "synthesis", "abstract", "coherent",
  "integrity", "analogy", "benevolent", "convoluted", "deduce", "elucidate", "feasible", "gregarious", "hypothesis", "inference",
  "juxtapose", "kinetic", "latent", "momentum", "nuance", "optimal", "persevere", "quintessential", "redundant", "scrutinize",
  "tangible", "unprecedented", "versatile", "wane", "zealous", "articulate", "brevity", "cognizant", "discern", "eminent",
];

/** Changes once a day, so everyone sees the same word of the day. */
const dayIndex = () => Math.floor(new Date().setHours(0, 0, 0, 0) / 86_400_000);

const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key);
      return v ? (JSON.parse(v) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, v: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  },
};

function Chips({ label, words, onPick, tone = "maroon" }: { label: string; words: string[]; onPick: (w: string) => void; tone?: "maroon" | "gold" | "ink" }) {
  if (!words.length) return null;
  return (
    <div>
      <p className="mb-2 text-[11.5px] font-bold tracking-[0.14em] text-ink-500 uppercase">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {words.map((w) => (
          <button
            key={w}
            onClick={() => onPick(w)}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-[13px] font-medium transition hover:-translate-y-0.5",
              tone === "maroon" && "border-maroon-200 bg-maroon-50 text-maroon-800 hover:bg-maroon-100",
              tone === "gold" && "border-gold-300 bg-gold-300/20 text-ink-800 hover:bg-gold-300/35",
              tone === "ink" && "border-maroon-900/10 bg-white/80 text-ink-700 hover:bg-white",
            )}
          >
            {w}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DictionaryTool() {
  const isClient = useIsClient();
  const [input, setInput] = useState("");
  const [entry, setEntry] = useState<DictEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; suggestions: string[] } | null>(null);
  const [suggest, setSuggest] = useState<string[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore from localStorage after mount
    setRecent(store.get<string[]>("dict:recent", []));
    setSaved(store.get<string[]>("dict:saved", []));
  }, []);

  const lookup = useCallback(async (raw: string) => {
    const word = raw.trim().toLowerCase();
    if (!word) return;
    const id = ++reqId.current;
    setInput(word);
    setShowSuggest(false);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dictionary?word=${encodeURIComponent(word)}`);
      const data = await res.json();
      if (id !== reqId.current) return;
      if (!res.ok) {
        setEntry(null);
        setError({ message: data.error ?? "No definition found.", suggestions: data.suggestions ?? [] });
        return;
      }
      setEntry(data);
      setRecent((r) => {
        const next = [data.word, ...r.filter((w) => w !== data.word)].slice(0, 12);
        store.set("dict:recent", next);
        return next;
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      if (id === reqId.current) setError({ message: "Couldn't reach the dictionary. Check your connection and try again.", suggestions: [] });
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  // Autocomplete from Datamuse.
  useEffect(() => {
    const q = input.trim();
    if (q.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing suggestions for short input
      setSuggest([]);
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`https://api.datamuse.com/sug?s=${encodeURIComponent(q)}&max=7`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((d: { word: string }[]) => setSuggest(d.map((x) => x.word)))
        .catch(() => {});
    }, 160);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [input]);

  const speak = () => {
    if (!entry) return;
    if (entry.audio) {
      audio.current?.pause();
      audio.current = new Audio(entry.audio);
      audio.current.play().catch(() => speechSynthesis.speak(new SpeechSynthesisUtterance(entry.word)));
    } else if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(entry.word);
      u.lang = "en-US";
      u.rate = 0.85;
      speechSynthesis.speak(u);
    }
  };

  const toggleSave = () => {
    if (!entry) return;
    setSaved((s) => {
      const next = s.includes(entry.word) ? s.filter((w) => w !== entry.word) : [entry.word, ...s].slice(0, 100);
      store.set("dict:saved", next);
      return next;
    });
  };

  const copy = async () => {
    if (!entry) return;
    const text = `${entry.word}${entry.phonetic ? ` ${entry.phonetic}` : ""}\n` + entry.meanings.map((m) => `(${m.partOfSpeech}) ${m.senses[0]?.definition ?? ""}`).join("\n");
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const wotd = isClient ? WORDS_OF_THE_DAY[dayIndex() % WORDS_OF_THE_DAY.length] : WORDS_OF_THE_DAY[0];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader icon={BookA} title="Dictionary" subtitle="Meanings, pronunciation, examples, synonyms and antonyms — including technical terms" />

      {/* Search */}
      <div className="relative mt-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(input);
          }}
          className="relative flex items-center gap-2 rounded-[26px] border border-maroon-900/10 bg-white/85 p-2 shadow-soft focus-within:border-maroon-500/40 focus-within:ring-4 focus-within:ring-maroon-500/10"
        >
          <Search className="ml-3 size-5 shrink-0 text-ink-400" />
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setShowSuggest(true);
            }}
            onFocus={() => setShowSuggest(true)}
            onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
            placeholder="Search any English word or technical term…"
            className="h-12 min-w-0 flex-1 bg-transparent text-[17px] text-ink-900 outline-none placeholder:text-ink-400"
            autoComplete="off"
            aria-label="Word"
          />
          {input && (
            <button type="button" onClick={() => setInput("")} className="grid size-9 cursor-pointer place-items-center rounded-xl text-ink-400 hover:bg-maroon-900/6" aria-label="Clear">
              <X className="size-4" />
            </button>
          )}
          <button type="submit" className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-[20px] bg-gradient-to-br from-maroon-500 to-maroon-800 px-6 text-[14.5px] font-bold text-white shadow-glow transition hover:brightness-110">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Search
          </button>
        </form>
        <AnimatePresence>
          {showSuggest && suggest.length > 0 && (
            <motion.ul
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="absolute inset-x-4 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-maroon-900/10 bg-beige-50 shadow-xl"
            >
              {suggest.map((s) => (
                <li key={s}>
                  <button onMouseDown={(e) => e.preventDefault()} onClick={() => lookup(s)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-[14.5px] text-ink-800 hover:bg-maroon-700/[0.06]">
                    <Search className="size-3.5 text-ink-400" /> {s}
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {loading && !entry ? (
            <Panel className="space-y-3">
              <div className="h-10 w-1/3 animate-pulse rounded-xl bg-maroon-900/8" />
              <div className="h-4 w-1/4 animate-pulse rounded bg-maroon-900/6" />
              <div className="h-24 animate-pulse rounded-2xl bg-maroon-900/5" />
            </Panel>
          ) : error ? (
            <Panel>
              <p className="flex items-center gap-2 font-semibold text-maroon-800">
                <CircleAlert className="size-5" /> {error.message}
              </p>
              {error.suggestions.length > 0 && (
                <div className="mt-4">
                  <Chips label="Did you mean" words={error.suggestions} onPick={lookup} tone="ink" />
                </div>
              )}
            </Panel>
          ) : entry ? (
            <motion.div key={entry.word} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={cn("space-y-4", loading && "opacity-60")}>
              <Panel>
                <div className="flex flex-wrap items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-5xl font-semibold tracking-tight break-words text-maroon-900">{entry.word}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {entry.phonetic && <span className="font-mono text-[16px] text-maroon-600">{entry.phonetic}</span>}
                      {entry.meanings.map((m) => (
                        <span key={m.partOfSpeech} className="rounded-full bg-maroon-900/6 px-2.5 py-0.5 text-[12px] font-bold text-ink-700 italic">
                          {m.partOfSpeech}
                        </span>
                      ))}
                      {entry.source === "ai" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-300/30 px-2.5 py-0.5 text-[11.5px] font-bold text-ink-800">
                          <Sparkles className="size-3" /> AI definition
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={speak} className="grid size-14 cursor-pointer place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-white shadow-glow transition hover:scale-105" aria-label="Pronounce">
                      <Volume2 className="size-6" />
                    </button>
                    <button onClick={toggleSave} className="grid size-14 cursor-pointer place-items-center rounded-2xl border border-maroon-900/10 bg-white/80 text-maroon-700 transition hover:bg-white" aria-label="Save word">
                      {saved.includes(entry.word) ? <BookmarkCheck className="size-6" /> : <BookmarkPlus className="size-6" />}
                    </button>
                    <button onClick={copy} className="grid size-14 cursor-pointer place-items-center rounded-2xl border border-maroon-900/10 bg-white/80 text-maroon-700 transition hover:bg-white" aria-label="Copy">
                      {copied ? <span className="text-[11px] font-bold">Copied</span> : <Copy className="size-5" />}
                    </button>
                  </div>
                </div>
              </Panel>

              {entry.meanings.map((m, mi) => (
                <motion.div key={m.partOfSpeech} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * mi }}>
                  <Panel>
                    <div className="flex items-center gap-3">
                      <h3 className="font-display text-xl font-semibold text-maroon-800 italic">{m.partOfSpeech}</h3>
                      <span className="h-px flex-1 bg-maroon-900/10" />
                    </div>
                    <ol className="mt-3 space-y-3">
                      {m.senses.map((s, i) => (
                        <li key={i} className="flex gap-3">
                          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-maroon-700 text-[11px] font-bold text-beige-50">{i + 1}</span>
                          <div>
                            <p className="text-[15px] leading-relaxed text-ink-900">{s.definition}</p>
                            {s.example && <p className="mt-1 border-l-2 border-gold-400 pl-3 text-[14px] text-ink-600 italic">“{s.example}”</p>}
                          </div>
                        </li>
                      ))}
                    </ol>
                    {(m.synonyms.length > 0 || m.antonyms.length > 0) && (
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <Chips label="Synonyms" words={m.synonyms} onPick={lookup} />
                        <Chips label="Antonyms" words={m.antonyms} onPick={lookup} tone="ink" />
                      </div>
                    )}
                  </Panel>
                </motion.div>
              ))}

              <Panel className="space-y-4">
                <Chips label="More synonyms" words={entry.synonyms} onPick={lookup} />
                <Chips label="Antonyms" words={entry.antonyms} onPick={lookup} tone="ink" />
                <Chips label="Related words" words={entry.related} onPick={lookup} tone="gold" />
                <Chips label="Rhymes" words={entry.rhymes} onPick={lookup} tone="ink" />
                {entry.origin && (
                  <p className="text-[14px] text-ink-700">
                    <span className="font-bold">Origin: </span>
                    {entry.origin}
                  </p>
                )}
                {entry.sourceUrl && (
                  <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="block text-[12px] text-ink-500 underline">
                    Source: Wiktionary
                  </a>
                )}
              </Panel>
            </motion.div>
          ) : (
            <Panel className="text-center">
              <p className="text-[12px] font-bold tracking-[0.16em] text-gold-500 uppercase">Word of the day</p>
              <button onClick={() => lookup(wotd)} className="mt-2 cursor-pointer font-display text-5xl font-semibold text-maroon-900 transition hover:text-maroon-600">
                {wotd}
              </button>
              <p className="mt-2 text-[14px] text-ink-500">Tap it to see its meaning — or search any word above.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-1.5">
                {["algorithm", "entropy", "polymorphism", "resilient", "photosynthesis", "eloquent", "recursion", "thermodynamics"].map((w) => (
                  <button key={w} onClick={() => lookup(w)} className="cursor-pointer rounded-full border border-maroon-900/10 bg-white/80 px-3 py-1 text-[13px] text-ink-700 hover:bg-white">
                    {w}
                  </button>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <aside className="space-y-4">
          <Panel>
            <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.14em] text-ink-600 uppercase">
              <Clock className="size-3.5" /> Recent
            </p>
            {recent.length ? (
              <div className="flex flex-wrap gap-1.5">
                {recent.map((w) => (
                  <button key={w} onClick={() => lookup(w)} className="cursor-pointer rounded-full bg-maroon-900/6 px-3 py-1 text-[13px] text-ink-800 hover:bg-maroon-900/10">
                    {w}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-ink-500">Words you look up appear here.</p>
            )}
          </Panel>
          <Panel>
            <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.14em] text-ink-600 uppercase">
              <BookmarkCheck className="size-3.5" /> Saved words ({saved.length})
            </p>
            {saved.length ? (
              <div className="flex flex-wrap gap-1.5">
                {saved.map((w) => (
                  <button key={w} onClick={() => lookup(w)} className="cursor-pointer rounded-full border border-gold-300 bg-gold-300/20 px-3 py-1 text-[13px] text-ink-800 hover:bg-gold-300/35">
                    {w}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-ink-500">Tap the bookmark on a word to build your vocabulary list.</p>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
