"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, BookMarked, BookOpen, Clock, ExternalLink, Library, Loader2, Search, Sparkles, X } from "lucide-react";
import { Aurora, GridPattern } from "@/components/fx/aurora";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/tools/tool-page";
import { DEPARTMENTS, OPEN_TEXTBOOKS } from "@/lib/library/catalog";
import { cn } from "@/lib/utils";

type Book = {
  key: string;
  title: string;
  authors: string[];
  year?: number;
  cover?: number;
  access: "public" | "borrowable" | "printdisabled" | "no_ebook";
  ia?: string;
  editions: number;
  pages?: number;
  subjects: string[];
};
type Access = "all" | "readable" | "free";

const ACCESS_BADGE: Record<Book["access"], { label: string; cls: string }> = {
  public: { label: "Free to read", cls: "bg-emerald-600 text-white" },
  borrowable: { label: "Borrow free", cls: "bg-gold-400 text-maroon-950" },
  printdisabled: { label: "Preview", cls: "bg-maroon-900/70 text-beige-50" },
  no_ebook: { label: "Catalog only", cls: "bg-ink-700/80 text-beige-50" },
};

const RECENT_KEY = "cb:library:recent";
const readRecent = (): Book[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as Book[];
  } catch {
    return [];
  }
};

function Cover({ book, className }: { book: Book; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!book.cover || failed) {
    return (
      <div className={cn("grid place-items-center bg-gradient-to-br from-maroon-600 to-maroon-900 p-3 text-center", className)}>
        <span className="line-clamp-4 font-display text-[13px] leading-tight font-semibold text-beige-50">{book.title}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Open Library covers
    <img
      src={`https://covers.openlibrary.org/b/id/${book.cover}-M.jpg`}
      alt={`Cover of ${book.title}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}

function Reader({ book, onClose }: { book: Book; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return createPortal(
    <motion.div className="fixed inset-0 z-[80] flex flex-col bg-ink-950" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 bg-maroon-950 px-4 py-3 text-beige-50">
        <BookOpen className="size-5 text-gold-300" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{book.title}</p>
          <p className="truncate text-[12px] text-beige-300/70">
            {book.authors.join(", ")}
            {book.access === "borrowable" && " · Preview — borrow free on Open Library for full access"}
          </p>
        </div>
        {book.access === "borrowable" && (
          <a href={`https://openlibrary.org${book.key}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-gold-300 px-3 py-2 text-[12.5px] font-bold text-maroon-950">
            Borrow free <ArrowUpRight className="size-3.5" />
          </a>
        )}
        <a
          href={`https://archive.org/details/${book.ia}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[12.5px] font-semibold hover:bg-white/20"
        >
          Open full screen <ExternalLink className="size-3.5" />
        </a>
        <button onClick={onClose} className="grid size-10 place-items-center rounded-xl hover:bg-white/10" aria-label="Close reader">
          <X className="size-5" />
        </button>
      </div>
      <iframe
        src={`https://archive.org/embed/${book.ia}`}
        title={book.title}
        className="min-h-0 w-full flex-1 bg-white"
        allow="fullscreen"
        allowFullScreen
      />
    </motion.div>,
    document.body,
  );
}

function BookCard({ book, onRead }: { book: Book; onRead: (b: Book) => void }) {
  const badge = ACCESS_BADGE[book.access] ?? ACCESS_BADGE.no_ebook;
  const readable = Boolean(book.ia) && (book.access === "public" || book.access === "borrowable" || book.access === "printdisabled");
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="group flex flex-col overflow-hidden rounded-[22px] border border-maroon-900/10 bg-white/85 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
    >
      <button onClick={() => readable && onRead(book)} className="relative aspect-[2/3] w-full overflow-hidden bg-beige-200" disabled={!readable} aria-label={`Read ${book.title}`}>
        <Cover book={book} className="size-full transition-transform duration-500 group-hover:scale-105" />
        <span className={cn("absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow", badge.cls)}>{badge.label}</span>
      </button>
      <div className="flex flex-1 flex-col p-3">
        <p className="line-clamp-2 text-[13.5px] leading-snug font-bold text-ink-900" title={book.title}>
          {book.title}
        </p>
        <p className="mt-0.5 line-clamp-1 text-[12px] text-ink-500">{book.authors.join(", ") || "Unknown author"}</p>
        <p className="mt-0.5 text-[11px] text-ink-400">
          {[book.year, book.pages ? `${book.pages} pages` : "", book.editions > 1 ? `${book.editions} editions` : ""].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-auto flex gap-1.5 pt-3">
          {readable ? (
            <button onClick={() => onRead(book)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-maroon-700 py-2 text-[12px] font-bold text-beige-50 hover:bg-maroon-800">
              <BookOpen className="size-3.5" /> {book.access === "public" ? "Read now" : "Preview"}
            </button>
          ) : null}
          <a
            href={`https://openlibrary.org${book.key}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-xl border border-maroon-900/12 py-2 text-[12px] font-semibold text-ink-700 hover:bg-white",
              readable ? "px-2.5" : "flex-1",
            )}
            aria-label="Book details"
          >
            {!readable && "Details "} <ArrowUpRight className="size-3.5" />
          </a>
        </div>
      </div>
    </motion.div>
  );
}

export function LibraryTool({ initialQuery }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [access, setAccess] = useState<Access>("all");
  const [sort, setSort] = useState("relevance");
  const [dept, setDept] = useState(DEPARTMENTS[0].id);
  const [results, setResults] = useState<{ q: string; total: number; books: Book[]; page: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<{ total: number | null; free: number | null; subjects: Record<string, number | null> }>({ total: null, free: null, subjects: {} });
  const [reading, setReading] = useState<Book | null>(null);
  const [recent, setRecent] = useState<Book[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const department = DEPARTMENTS.find((d) => d.id === dept)!;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- per-viewer reading list from local storage
    setRecent(readRecent());
  }, []);

  useEffect(() => {
    let alive = true;
    fetch(`/api/library/counts?subjects=${encodeURIComponent(department.subjects.join("|"))}`)
      .then((r) => r.json())
      .then((d) => alive && setCounts((c) => ({ total: d.total ?? c.total, free: d.free ?? c.free, subjects: { ...c.subjects, ...(d.subjects ?? {}) } })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [department]);

  const search = useCallback(
    async (q: string, page = 1, acc = access, s = sort) => {
      const term = q.trim();
      if (!term) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/library/search?q=${encodeURIComponent(term)}&access=${acc}&sort=${s}&page=${page}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setResults((prev) => ({ q: term, total: data.total, page, books: page > 1 && prev ? [...prev.books, ...data.books] : data.books }));
        if (page === 1) setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      } catch (err) {
        setError(err instanceof Error && err.message ? err.message : "Couldn't reach the library. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [access, sort],
  );

  const firstRun = useRef(false);
  useEffect(() => {
    if (initialQuery && !firstRun.current) {
      firstRun.current = true;
      search(initialQuery);
    }
  }, [initialQuery, search]);

  function openBook(b: Book) {
    setReading(b);
    const next = [b, ...readRecent().filter((x) => x.key !== b.key)].slice(0, 12);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  }

  const fmt = (n: number | null | undefined) => (typeof n === "number" ? n.toLocaleString("en-IN") : "—");

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <section className="grain relative overflow-hidden rounded-[32px] bg-[radial-gradient(130%_120%_at_0%_0%,#8c1a2e_0%,#4a0b16_48%,#22040a_100%)] p-6 text-beige-50 shadow-lift sm:p-10">
        <Aurora />
        <GridPattern light />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[12px] font-semibold text-beige-200 backdrop-blur-md">
            <Library className="size-3.5 text-gold-300" /> Campus Buddy E-Library
          </span>
          <h1 className="mt-4 font-display text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
            <span className="text-gradient-cream">{counts.total ? `${fmt(counts.total)}+` : "100,000+"}</span> B.Tech books
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] text-beige-200/80">
            Search every engineering subject. {counts.free ? `${fmt(counts.free)} books are completely free to read right here; ` : ""}thousands more can be borrowed free with an Open Library account.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search(query);
            }}
            className="mt-6 flex max-w-3xl flex-col gap-2 sm:flex-row"
          >
            <label className="flex h-13 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 backdrop-blur-xl focus-within:border-gold-300/50 focus-within:bg-white/15">
              <Search className="size-5 text-gold-300" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by topic, title or author — e.g. Operating Systems, Galvin"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-beige-200/50"
                aria-label="Search books"
              />
            </label>
            <button type="submit" className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 px-6 text-[14px] font-bold text-maroon-900 shadow-lg hover:brightness-105">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Search
            </button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "All books"],
                ["readable", "Readable online"],
                ["free", "Free to read now"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => {
                  setAccess(v);
                  if (results) search(results.q, 1, v);
                }}
                className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold transition", access === v ? "bg-gold-300 text-maroon-950" : "bg-white/10 text-beige-100 hover:bg-white/20")}
              >
                {label}
              </button>
            ))}
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                if (results) search(results.q, 1, access, e.target.value);
              }}
              className="rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold text-beige-100 outline-none [&>option]:text-ink-900"
              aria-label="Sort"
            >
              <option value="relevance">Most relevant</option>
              <option value="editions">Most popular</option>
              <option value="new">Newest</option>
            </select>
          </div>
        </div>
      </section>

      {recent.length > 0 && !results && (
        <section className="mt-8">
          <p className="mb-3 flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-ink-500 uppercase">
            <Clock className="size-4" /> Continue reading
          </p>
          <div className="scroll-thin -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {recent.map((b) => (
              <button key={b.key} onClick={() => setReading(b)} className="w-28 shrink-0 text-left">
                <Cover book={b} className="aspect-[2/3] w-full rounded-xl shadow-soft" />
                <p className="mt-1.5 line-clamp-2 text-[12px] font-semibold text-ink-800">{b.title}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      <div ref={resultsRef} className="scroll-mt-6">
        {error && <p className="mt-6 rounded-2xl border border-maroon-500/25 bg-maroon-50 px-4 py-3 text-[13px] font-medium text-maroon-800">{error}</p>}
        {results && (
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Search results</p>
                <h2 className="font-display text-2xl font-semibold text-maroon-900">
                  {fmt(results.total)} books for “{results.q}”
                </h2>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setResults(null)}>
                <X className="size-4" /> Back to catalogue
              </Button>
            </div>
            {results.books.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {results.books.map((b) => (
                  <BookCard key={b.key} book={b} onRead={openBook} />
                ))}
              </div>
            ) : (
              <Panel className="text-center text-[14px] text-ink-500">No books found — try a broader topic or switch to “All books”.</Panel>
            )}
            {results.books.length < results.total && results.books.length > 0 && (
              <div className="mt-6 text-center">
                <Button variant="secondary" onClick={() => search(results.q, results.page + 1)} loading={loading}>
                  Load more books
                </Button>
              </div>
            )}
          </section>
        )}
      </div>

      {!results && (
        <>
          <section className="mt-10">
            <p className="text-[12px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Browse by branch</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-maroon-900">B.Tech catalogue</h2>
            <div className="scroll-thin -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-2">
              {DEPARTMENTS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDept(d.id)}
                  className={cn(
                    "shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold transition",
                    dept === d.id ? "bg-maroon-700 text-beige-50 shadow-soft" : "border border-maroon-900/12 bg-white/70 text-ink-700 hover:text-maroon-800",
                  )}
                >
                  {d.short} · {d.name}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={dept} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {department.subjects.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setQuery(s);
                      search(s);
                    }}
                    className="group flex items-center gap-3 rounded-2xl border border-maroon-900/10 bg-white/80 p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-maroon-500/30 hover:shadow-lift"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-beige-50">
                      <BookMarked className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold text-ink-900">{s}</span>
                      <span className="block text-[12px] text-ink-500">{counts.subjects[s] != null ? `${fmt(counts.subjects[s])} books` : "Counting…"}</span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-ink-400 transition group-hover:text-maroon-600" />
                  </button>
                ))}
              </motion.div>
            </AnimatePresence>
          </section>

          <section className="mt-12">
            <p className="flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
              <Sparkles className="size-4" /> 100% free & complete
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-maroon-900">Open textbooks</h2>
            <p className="mt-1 text-[14px] text-ink-500">Full textbooks published free by their authors and top universities.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {OPEN_TEXTBOOKS.map((b) => (
                <a
                  key={b.url}
                  href={b.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-2xl border border-maroon-900/10 bg-white/80 p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-300/40 text-maroon-800">
                    <BookOpen className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-ink-900">{b.title}</span>
                    <span className="block truncate text-[12px] text-ink-500">
                      {b.author} · {b.tag}
                    </span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-ink-400 group-hover:text-maroon-600" />
                </a>
              ))}
            </div>
          </section>
          <p className="mt-10 text-center text-[11.5px] text-ink-400">
            Catalogue and reader provided by{" "}
            <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer" className="underline">
              Open Library
            </a>{" "}
            and the{" "}
            <a href="https://archive.org" target="_blank" rel="noopener noreferrer" className="underline">
              Internet Archive
            </a>
            .
          </p>
        </>
      )}

      <AnimatePresence>{reading && <Reader book={reading} onClose={() => setReading(null)} />}</AnimatePresence>
    </div>
  );
}
