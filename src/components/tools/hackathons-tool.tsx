"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, CircleAlert, ExternalLink, Globe, Loader2, MapPin, RefreshCw, Search, Trophy, Users, Zap } from "lucide-react";
import { ToolHeader } from "@/components/tools/tool-page";
import type { Hackathon } from "@/app/api/hackathons/route";
import { cn } from "@/lib/utils";
import { useIsClient } from "@/lib/hooks";

type ModeFilter = "all" | "online" | "offline";
type Sort = "deadline" | "popular" | "prize";

const PROGRAMS = [
  { name: "Smart India Hackathon", about: "Government of India's national hackathon for students.", url: "https://sih.gov.in/", domain: "sih.gov.in" },
  { name: "Unstop Hackathons", about: "College and corporate hackathons across India.", url: "https://unstop.com/hackathons", domain: "unstop.com" },
  { name: "Devfolio", about: "India's largest community hackathons (ETHIndia, HackThisFall…).", url: "https://devfolio.co/hackathons", domain: "devfolio.co" },
  { name: "Major League Hacking", about: "Student hackathons worldwide, many online.", url: "https://mlh.io/", domain: "mlh.io" },
  { name: "HackerEarth", about: "Corporate hiring hackathons and challenges.", url: "https://www.hackerearth.com/challenges/hackathon/", domain: "hackerearth.com" },
  { name: "Devpost", about: "Global online hackathons with big prizes.", url: "https://devpost.com/hackathons", domain: "devpost.com" },
  { name: "Kaggle Competitions", about: "Data science and ML competitions.", url: "https://www.kaggle.com/competitions", domain: "kaggle.com" },
  { name: "Microsoft Imagine Cup", about: "Global student startup competition.", url: "https://imaginecup.microsoft.com/", domain: "imaginecup.microsoft.com" },
];

function daysLeft(iso: string | null, now: number) {
  if (!iso) return null;
  const d = Math.ceil((new Date(iso).getTime() - now) / 86_400_000);
  return d;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

function Card({ h, now, i }: { h: Hackathon; now: number; i: number }) {
  const left = daysLeft(h.regEndsAt, now);
  return (
    <motion.a
      layout
      href={h.url}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ delay: Math.min(i, 12) * 0.03 }}
      className="group flex flex-col rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-5 shadow-soft transition hover:-translate-y-1 hover:border-maroon-500/30 hover:shadow-[0_22px_50px_-24px_rgb(122_21_38/0.45)]"
    >
      <div className="flex items-start gap-3">
        {h.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- organiser logo served by the listing platform
          <img src={h.logo} alt="" className="size-12 shrink-0 rounded-2xl border border-maroon-900/8 bg-white object-contain p-1" loading="lazy" />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-white">
            <Zap className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[17px] leading-snug font-semibold text-maroon-900 group-hover:text-maroon-700">{h.title}</h3>
          {h.organiser && <p className="truncate text-[12.5px] text-ink-500">{h.organiser}</p>}
        </div>
        {left !== null && (
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold",
              left <= 2 ? "bg-maroon-600 text-white" : left <= 7 ? "bg-gold-300/50 text-ink-900" : "bg-emerald-50 text-emerald-700",
            )}
          >
            {left <= 0 ? "Closes today" : `${left} day${left === 1 ? "" : "s"} left`}
          </span>
        )}
      </div>
      {h.tagline && <p className="mt-3 line-clamp-3 text-[13.5px] leading-relaxed text-ink-700">{h.tagline}</p>}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-ink-600">
        <span className="inline-flex items-center gap-1">
          {h.mode === "online" ? <Globe className="size-3.5" /> : <MapPin className="size-3.5" />}
          {h.mode === "online" ? "Online" : h.city || (h.mode === "hybrid" ? "Hybrid" : "Offline")}
        </span>
        {h.regEndsAt && (
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="size-3.5" /> Register by {fmt(h.regEndsAt)}
          </span>
        )}
        {h.team && (
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" /> Team {h.team}
          </span>
        )}
        {h.prize && (
          <span className="inline-flex items-center gap-1 font-semibold text-maroon-800">
            <Trophy className="size-3.5" /> {h.prize}
          </span>
        )}
      </div>
      {h.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {h.tags.map((t) => (
            <span key={t} className="rounded-full bg-maroon-900/6 px-2.5 py-0.5 text-[11.5px] text-ink-700">
              {t}
            </span>
          ))}
        </div>
      )}
      <div className="mt-4 flex items-center justify-between border-t border-maroon-900/8 pt-3">
        <span className="text-[11.5px] text-ink-500">
          via {h.source}
          {h.registered ? ` · ${h.registered.toLocaleString("en-IN")} registered` : ""}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-700 px-3 py-1.5 text-[12.5px] font-bold text-beige-50 transition group-hover:bg-maroon-600">
          Register <ExternalLink className="size-3.5" />
        </span>
      </div>
    </motion.a>
  );
}

export function HackathonsTool() {
  const isClient = useIsClient();
  const [data, setData] = useState<Hackathon[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<ModeFilter>("all");
  const [sort, setSort] = useState<Sort>("deadline");
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(0);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/hackathons");
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Couldn't load hackathons.");
      setData(j.hackathons);
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load hackathons.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void load();
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const prizeOf = (h: Hackathon) => Number(h.prize.replace(/[^\d]/g, "")) || 0;
    const out = (data ?? []).filter(
      (h) =>
        (mode === "all" || (mode === "online" ? h.mode === "online" : h.mode !== "online")) &&
        (!q || `${h.title} ${h.organiser} ${h.city} ${h.tags.join(" ")} ${h.tagline}`.toLowerCase().includes(q)),
    );
    if (sort === "popular") out.sort((a, b) => (b.registered ?? 0) - (a.registered ?? 0));
    if (sort === "prize") out.sort((a, b) => prizeOf(b) - prizeOf(a));
    return out;
  }, [data, mode, sort, query]);

  const closingSoon = isClient && data ? data.filter((h) => (daysLeft(h.regEndsAt, now) ?? 99) <= 3).length : 0;

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={Trophy}
        title="Hackathons"
        subtitle="Live hackathons open for registration across India — tap one to register"
        actions={
          <button onClick={load} disabled={loading} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-2xl border border-maroon-900/12 bg-white/80 px-3.5 text-[13px] font-semibold text-ink-700 hover:bg-white disabled:opacity-50">
            <RefreshCw className={cn("size-4", loading && "animate-spin")} /> Refresh
          </button>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-gradient-to-br from-maroon-600 to-maroon-900 p-4 text-beige-50 shadow-glow">
          <p className="font-display text-3xl font-semibold">{data ? data.length : "—"}</p>
          <p className="text-[12.5px] font-semibold text-beige-200/85">Open hackathons right now</p>
        </div>
        <div className="rounded-2xl border border-maroon-900/10 bg-white/75 p-4">
          <p className="font-display text-3xl font-semibold text-maroon-900">{data ? data.filter((h) => h.mode === "online").length : "—"}</p>
          <p className="text-[12.5px] font-semibold text-ink-600">Online — join from anywhere</p>
        </div>
        <div className="rounded-2xl border border-maroon-900/10 bg-white/75 p-4">
          <p className="font-display text-3xl font-semibold text-maroon-900">{data ? closingSoon : "—"}</p>
          <p className="text-[12.5px] font-semibold text-ink-600">Registrations closing in 3 days</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <div className="flex rounded-2xl border border-maroon-900/10 bg-white/75 p-1">
          {(["all", "online", "offline"] as ModeFilter[]).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={cn("relative cursor-pointer rounded-xl px-3.5 py-1.5 text-[13px] font-bold capitalize", mode === m ? "text-beige-50" : "text-ink-600")}>
              {mode === m && <motion.span layoutId="hack-mode" className="absolute inset-0 rounded-xl bg-maroon-700" />}
              <span className="relative">{m === "offline" ? "In person" : m}</span>
            </button>
          ))}
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 cursor-pointer rounded-2xl border border-maroon-900/10 bg-white/75 px-3 text-[13px] font-semibold text-ink-700" aria-label="Sort">
          <option value="deadline">Closing soonest</option>
          <option value="popular">Most registrations</option>
          <option value="prize">Biggest prize pool</option>
        </select>
        <label className="relative ml-auto min-w-[220px] flex-1 sm:max-w-sm">
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, city, theme (AI, Web3…)"
            className="h-10 w-full rounded-2xl border border-maroon-900/10 bg-white/85 pr-3 pl-10 text-[13.5px] outline-none focus:border-maroon-500/40 focus:ring-4 focus:ring-maroon-500/10"
          />
        </label>
      </div>

      {error && (
        <p className="mt-5 flex items-center gap-2 text-[14px] text-maroon-700">
          <CircleAlert className="size-4" /> {error}
        </p>
      )}

      {data === null && !error ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-ink-600">
          <Loader2 className="size-5 animate-spin text-maroon-600" /> Finding live hackathons…
        </div>
      ) : (
        <motion.div layout className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((h, i) => (
              <Card key={h.id} h={h} now={now} i={i} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
      {data && list.length === 0 && <p className="py-14 text-center text-[14px] text-ink-500">No hackathons match — try another search.</p>}

      <h2 className="mt-10 font-display text-xl font-semibold text-maroon-900">Big hackathon programmes</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PROGRAMS.map((p) => (
          <a key={p.name} href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-2xl border border-maroon-900/10 bg-white/75 p-4 transition hover:-translate-y-0.5 hover:bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element -- official favicon */}
            <img src={`https://www.google.com/s2/favicons?domain=${p.domain}&sz=64`} alt="" className="size-8 rounded-lg" loading="lazy" />
            <div>
              <p className="flex items-center gap-1 text-[14px] font-bold text-ink-900">
                {p.name} <ExternalLink className="size-3 text-ink-400" />
              </p>
              <p className="text-[12.5px] text-ink-600">{p.about}</p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
