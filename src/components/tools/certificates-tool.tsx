"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Award, BadgeCheck, CheckCircle2, Clock, ExternalLink, Search, Signal, Star } from "lucide-react";
import { ToolHeader } from "@/components/tools/tool-page";
import { CERTIFICATES, CERT_CATEGORIES, type Cert, type CertCost } from "@/lib/certificates/catalog";
import { cn } from "@/lib/utils";

type Track = "saved" | "progress" | "done";
const COST_FILTERS: { value: "all" | CertCost; label: string }[] = [
  { value: "all", label: "All" },
  { value: "free", label: "Free" },
  { value: "audit", label: "Free to learn" },
  { value: "paid", label: "Paid" },
];
const COST_BADGE: Record<CertCost, { label: string; cls: string }> = {
  free: { label: "Free certificate", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  audit: { label: "Free to learn · paid certificate", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  paid: { label: "Paid", cls: "bg-maroon-50 text-maroon-700 border-maroon-200" },
};

const keyOf = (c: Cert) => `${c.provider}|${c.title}`;

function Card({ cert, track, onTrack, i }: { cert: Cert; track?: Track; onTrack: (t: Track | null) => void; i: number }) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ delay: Math.min(i, 12) * 0.025 }}
      className="group relative flex flex-col rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft transition hover:-translate-y-1 hover:border-maroon-500/30 hover:shadow-[0_22px_50px_-24px_rgb(122_21_38/0.45)]"
    >
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- official favicon from the provider's own domain */}
        <img
          src={`https://www.google.com/s2/favicons?domain=${cert.domain}&sz=128`}
          alt=""
          className="size-11 shrink-0 rounded-2xl border border-maroon-900/8 bg-white p-1.5"
          loading="lazy"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-bold tracking-wide text-ink-500">{cert.provider}</p>
          <h3 className="mt-0.5 font-display text-[17px] leading-snug font-semibold text-maroon-900">{cert.title}</h3>
        </div>
        <button
          onClick={() => onTrack(track ? null : "saved")}
          className={cn("grid size-8 shrink-0 cursor-pointer place-items-center rounded-xl transition", track ? "text-gold-500" : "text-ink-400 hover:bg-maroon-900/6 hover:text-gold-500")}
          aria-label={track ? "Remove from my list" : "Save"}
          title={track ? "Remove from my list" : "Save to my list"}
        >
          <Star className={cn("size-[18px]", track && "fill-current")} />
        </button>
      </div>
      <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-ink-700">{cert.about}</p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] font-semibold">
        <span className={cn("rounded-full border px-2.5 py-0.5", COST_BADGE[cert.cost].cls)}>{COST_BADGE[cert.cost].label}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-maroon-900/6 px-2.5 py-0.5 text-ink-700">
          <Signal className="size-3" /> {cert.level}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-maroon-900/6 px-2.5 py-0.5 text-ink-700">
          <Clock className="size-3" /> {cert.duration}
        </span>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <a
          href={cert.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => !track && onTrack("progress")}
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-[13.5px] font-bold text-white shadow-[0_10px_24px_-12px_rgb(122_21_38/0.8)] transition hover:brightness-110"
        >
          Start certificate <ExternalLink className="size-4" />
        </a>
        {track && track !== "saved" && (
          <button
            onClick={() => onTrack(track === "done" ? "progress" : "done")}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-2xl border px-3 text-[12.5px] font-bold transition",
              track === "done" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-maroon-900/12 bg-white/80 text-ink-700 hover:bg-white",
            )}
          >
            <CheckCircle2 className="size-4" /> {track === "done" ? "Completed" : "Mark done"}
          </button>
        )}
      </div>
    </motion.article>
  );
}

export function CertificatesTool() {
  const [cost, setCost] = useState<"all" | CertCost>("all");
  const [category, setCategory] = useState<string>("");
  const [provider, setProvider] = useState("");
  const [level, setLevel] = useState("");
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState<"" | Track | "any">("");
  const [tracked, setTracked] = useState<Record<string, Track>>({});

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore from localStorage after mount
      setTracked(JSON.parse(localStorage.getItem("certs:tracked") ?? "{}"));
    } catch {}
  }, []);

  const setTrack = (c: Cert, t: Track | null) =>
    setTracked((prev) => {
      const next = { ...prev };
      if (t) next[keyOf(c)] = t;
      else delete next[keyOf(c)];
      try {
        localStorage.setItem("certs:tracked", JSON.stringify(next));
      } catch {}
      return next;
    });

  const providers = useMemo(() => [...new Set(CERTIFICATES.map((c) => c.provider.split(" · ")[0]))].sort(), []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CERTIFICATES.filter(
      (c) =>
        (cost === "all" || c.cost === cost) &&
        (!category || c.category === category) &&
        (!provider || c.provider.split(" · ")[0] === provider) &&
        (!level || c.level === level) &&
        (!mine || (mine === "any" ? tracked[keyOf(c)] : tracked[keyOf(c)] === mine)) &&
        (!q || `${c.title} ${c.provider} ${c.about} ${c.category}`.toLowerCase().includes(q)),
    );
  }, [cost, category, provider, level, mine, query, tracked]);

  const counts = useMemo(
    () => ({
      free: CERTIFICATES.filter((c) => c.cost === "free").length,
      audit: CERTIFICATES.filter((c) => c.cost === "audit").length,
      paid: CERTIFICATES.filter((c) => c.cost === "paid").length,
      done: Object.values(tracked).filter((t) => t === "done").length,
      progress: Object.values(tracked).filter((t) => t === "progress").length,
    }),
    [tracked],
  );

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader icon={Award} title="Certificates" subtitle={`${CERTIFICATES.length} certifications from NPTEL, Cisco, Google, Microsoft, AWS, Coursera, Udemy, HackerRank and more`} />

      {/* Summary */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Free certificates", counts.free, "from-emerald-500 to-emerald-700"],
          ["Free to learn", counts.audit, "from-gold-400 to-gold-500"],
          ["Paid", counts.paid, "from-maroon-500 to-maroon-800"],
          ["In progress", counts.progress, "from-ink-700 to-ink-900"],
          ["Completed", counts.done, "from-maroon-700 to-maroon-950"],
        ].map(([label, n, g]) => (
          <div key={label as string} className={cn("rounded-2xl bg-gradient-to-br p-4 text-white shadow-soft", g as string)}>
            <p className="font-display text-3xl font-semibold">{n as number}</p>
            <p className="text-[12.5px] font-semibold opacity-90">{label as string}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="sticky top-0 z-10 -mx-2 mt-6 rounded-[24px] bg-beige-100/85 px-2 py-3 backdrop-blur-xl lg:top-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-2xl border border-maroon-900/10 bg-white/75 p-1">
            {COST_FILTERS.map((f) => (
              <button key={f.value} onClick={() => setCost(f.value)} className={cn("relative cursor-pointer rounded-xl px-3.5 py-1.5 text-[13px] font-bold", cost === f.value ? "text-beige-50" : "text-ink-600 hover:text-maroon-800")}>
                {cost === f.value && <motion.span layoutId="cert-cost" className="absolute inset-0 rounded-xl bg-maroon-700" />}
                <span className="relative">{f.label}</span>
              </button>
            ))}
          </div>
          <select value={provider} onChange={(e) => setProvider(e.target.value)} className="h-10 cursor-pointer rounded-2xl border border-maroon-900/10 bg-white/75 px-3 text-[13px] font-semibold text-ink-700" aria-label="Provider">
            <option value="">All providers</option>
            {providers.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="h-10 cursor-pointer rounded-2xl border border-maroon-900/10 bg-white/75 px-3 text-[13px] font-semibold text-ink-700" aria-label="Level">
            <option value="">All levels</option>
            <option>Beginner</option>
            <option>Intermediate</option>
            <option>Advanced</option>
          </select>
          <select value={mine} onChange={(e) => setMine(e.target.value as typeof mine)} className="h-10 cursor-pointer rounded-2xl border border-maroon-900/10 bg-white/75 px-3 text-[13px] font-semibold text-ink-700" aria-label="My list">
            <option value="">Everything</option>
            <option value="any">My list</option>
            <option value="saved">Saved</option>
            <option value="progress">In progress</option>
            <option value="done">Completed</option>
          </select>
          <label className="relative ml-auto min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Python, AWS, cybersecurity…"
              className="h-10 w-full rounded-2xl border border-maroon-900/10 bg-white/85 pr-3 pl-10 text-[13.5px] outline-none focus:border-maroon-500/40 focus:ring-4 focus:ring-maroon-500/10"
            />
          </label>
        </div>
        <div className="scroll-thin mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
          {["", ...CERT_CATEGORIES].map((cat) => (
            <button
              key={cat || "all"}
              onClick={() => setCategory(cat)}
              className={cn(
                "shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold transition",
                category === cat ? "border-maroon-700 bg-maroon-700 text-beige-50" : "border-maroon-900/10 bg-white/70 text-ink-700 hover:bg-white",
              )}
            >
              {cat || "All categories"}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-600">
        <BadgeCheck className="size-4 text-maroon-600" /> {list.length} certification{list.length === 1 ? "" : "s"} · each opens the provider&apos;s official page in a new tab
      </p>

      <motion.div layout className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {list.map((c, i) => (
            <Card key={keyOf(c)} cert={c} i={i} track={tracked[keyOf(c)]} onTrack={(t) => setTrack(c, t)} />
          ))}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && <p className="py-16 text-center text-[14px] text-ink-500">No certifications match these filters.</p>}

      <p className="mt-8 text-center text-[12px] text-ink-500">
        Prices and availability are set by each provider and can change — check the provider&apos;s page before you enrol.
      </p>
    </div>
  );
}
