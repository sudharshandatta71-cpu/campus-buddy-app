"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  CircleAlert,
  Clock,
  FileUser,
  Landmark,
  Lightbulb,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { useDocumentUpload } from "@/components/docs/dropzone";
import { AttachFile } from "@/components/docs/attach-file";
import { useJsonStream } from "@/components/docs/use-json-stream";
import { Button } from "@/components/ui/button";
import { ChoiceGrid, Panel, ToolHeader } from "@/components/tools/tool-page";
import { HistoryButton } from "@/components/history/history-panel";
import { useResultHistory } from "@/components/history/use-result-history";
import { toPayload } from "@/lib/documents/payload";
import { cn } from "@/lib/utils";

type Sector = "private" | "government";
type Kind = "job" | "internship";
type Listing = {
  id: string;
  title: string;
  company: string;
  location: string;
  level: string;
  posted: string;
  url: string;
  source: string;
  salary?: string;
  tags: string[];
};
type Profile = {
  name: string;
  summary: string;
  roles: string[];
  skills: string[];
  experience_level: string;
  locations: string[];
  keywords: string[];
  tips: string[];
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const enc = encodeURIComponent;

function privatePortals(q: string, kind: Kind, loc: string) {
  const intern = kind === "internship";
  const place = loc && !/^india$/i.test(loc) ? loc : "India";
  const city = !/^(india|remote)$/i.test(loc) && loc ? `-in-${slug(loc)}` : "";
  return [
    { name: "LinkedIn Jobs", domain: "linkedin.com", url: `https://www.linkedin.com/jobs/search/?keywords=${enc(q)}&location=${enc(place)}${intern ? "&f_E=1" : ""}` },
    { name: "Google Jobs", domain: "google.com", url: `https://www.google.com/search?q=${enc(`${q} ${intern ? "internship" : "jobs"} ${place}`)}&ibp=htl;jobs` },
    { name: "Naukri", domain: "naukri.com", url: `https://www.naukri.com/${slug(q)}${intern ? "-internship" : ""}-jobs${city}` },
    {
      name: "Internshala",
      domain: "internshala.com",
      url: intern ? `https://internshala.com/internships/${slug(q)}-internship${city}` : `https://internshala.com/jobs/${slug(q)}-jobs${city}`,
    },
    { name: "Indeed", domain: "in.indeed.com", url: `https://in.indeed.com/jobs?q=${enc(intern ? `${q} intern` : q)}&l=${enc(/remote/i.test(loc) ? "Remote" : place === "India" ? "" : place)}` },
    { name: "Foundit", domain: "foundit.in", url: `https://www.foundit.in/srp/results?query=${enc(q)}${place !== "India" ? `&locations=${enc(place)}` : ""}` },
    { name: "Glassdoor", domain: "glassdoor.co.in", url: `https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword=${enc(q)}` },
    { name: "Unstop", domain: "unstop.com", url: `https://unstop.com/${intern ? "internships" : "jobs"}?searchTerm=${enc(q)}` },
    { name: "Wellfound (startups)", domain: "wellfound.com", url: `https://wellfound.com/jobs?query=${enc(q)}` },
    { name: "Cutshort", domain: "cutshort.io", url: `https://cutshort.io/jobs/${slug(q)}-jobs` },
    ...(intern
      ? [
          { name: "AICTE Internship Portal", domain: "internship.aicte-india.org", url: "https://internship.aicte-india.org/" },
          { name: "PM Internship Scheme", domain: "pminternship.mca.gov.in", url: "https://pminternship.mca.gov.in/" },
        ]
      : []),
    { name: "National Career Service", domain: "ncs.gov.in", url: "https://www.ncs.gov.in/" },
  ];
}

const GOV_PORTALS = [
  { name: "UPSC — Active exams", domain: "upsc.gov.in", url: "https://upsc.gov.in/examinations/active-exams", note: "Civil Services, ESE (Engineering Services), CDS, NDA" },
  { name: "SSC", domain: "ssc.gov.in", url: "https://ssc.gov.in/", note: "CGL, CHSL, JE (Junior Engineer), CPO, MTS" },
  { name: "IBPS", domain: "ibps.in", url: "https://www.ibps.in/", note: "Bank PO, Clerk, Specialist Officer (IT)" },
  { name: "SBI Careers", domain: "sbi.co.in", url: "https://sbi.co.in/web/careers", note: "PO, Clerk, SO, Apprentice" },
  { name: "RBI Opportunities", domain: "opportunities.rbi.org.in", url: "https://opportunities.rbi.org.in/", note: "Grade B, Assistant, Officers" },
  { name: "Railway Recruitment (RRB)", domain: "indianrailways.gov.in", url: "https://indianrailways.gov.in/railwayboard/view_section.jsp?lang=0&id=0,7,1281", note: "JE, ALP, Technician, NTPC" },
  { name: "ISRO Careers", domain: "isro.gov.in", url: "https://www.isro.gov.in/Careers.html", note: "Scientist/Engineer 'SC' via ICRB" },
  { name: "DRDO Careers", domain: "drdo.gov.in", url: "https://www.drdo.gov.in/drdo/careers", note: "Scientist B, apprenticeships, JRF" },
  { name: "BEL Careers", domain: "bel-india.in", url: "https://bel-india.in/job-notifications/", note: "Probationary Engineers, Trainee Engineers" },
  { name: "BHEL Careers", domain: "careers.bhel.in", url: "https://careers.bhel.in/", note: "Engineer Trainees (often via GATE)" },
  { name: "NTPC Careers", domain: "careers.ntpc.co.in", url: "https://careers.ntpc.co.in/", note: "Engineering Executive Trainees via GATE" },
  { name: "C-DAC Careers", domain: "cdac.in", url: "https://www.cdac.in/index.aspx?id=current_jobs", note: "Project Engineers, Software roles" },
  { name: "Indian Army / Navy / Air Force", domain: "joinindianarmy.nic.in", url: "https://joinindianarmy.nic.in/", note: "TGC, SSC Tech entries for engineers" },
  { name: "Employment News", domain: "employmentnews.gov.in", url: "https://www.employmentnews.gov.in/", note: "Weekly official job notifications" },
  { name: "National Career Service", domain: "ncs.gov.in", url: "https://www.ncs.gov.in/", note: "Central & state government vacancies" },
];

const GOV_EXAMS: [RegExp, string][] = [
  [/engineer|engineering|software|computer|electr|mechan|civil|it\b/i, "GATE → PSU jobs (NTPC, BHEL, IOCL, ONGC, GAIL, PGCIL) · UPSC ESE · SSC JE · ISRO/DRDO Scientist exams"],
  [/bank|finance|account|commerce/i, "IBPS PO/Clerk/SO · SBI PO/Clerk · RBI Grade B · NABARD Grade A"],
  [/teach|lectur|professor/i, "UGC-NET · CTET / state TETs · KVS / NVS recruitment"],
  [/rail/i, "RRB JE · RRB NTPC · RRB ALP / Technician"],
  [/admin|civil service|ias|ips|officer/i, "UPSC Civil Services · State PSC exams · SSC CGL"],
];

function timeAgo(iso: string) {
  const d = (Date.now() - new Date(iso).getTime()) / 86_400_000;
  if (!Number.isFinite(d)) return "";
  if (d < 1) return "today";
  if (d < 2) return "yesterday";
  if (d < 30) return `${Math.floor(d)} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function PortalCard({ name, domain, url, note }: { name: string; domain: string; url: string; note?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3 rounded-2xl border border-maroon-900/10 bg-white/80 p-3 shadow-soft transition hover:-translate-y-0.5 hover:border-maroon-500/30 hover:shadow-lift"
    >
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-maroon-900/8 bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- official favicons */}
        <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" className="size-6" loading="lazy" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-bold text-ink-900">{name}</span>
        <span className="block truncate text-[11.5px] text-ink-500">{note ?? domain}</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-ink-400 transition group-hover:text-maroon-600" />
    </a>
  );
}

export function JobsTool({ openId }: { openId?: string }) {
  const [mode, setMode] = useState<"search" | "resume">("search");
  const [sector, setSector] = useState<Sector>("private");
  const [kind, setKind] = useState<Kind>("internship");
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("India");
  const [exp, setExp] = useState("fresher");
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState<{ q: string; kind: Kind; loc: string; sector: Sector } | null>(null);
  const upload = useDocumentUpload();
  const profileReq = useJsonStream<Profile>("/api/ai/jobs/profile");
  const autoSearched = useRef(false);
  const profile = profileReq.data;

  const history = useResultHistory({
    tool: "jobs",
    openId,
    onOpen: (conv) => {
      const m = conv.meta as { query?: string; kind?: Kind; location?: string; sector?: Sector; profile?: string };
      if (m.sector) setSector(m.sector);
      if (m.kind) setKind(m.kind);
      if (m.location) setLocation(m.location);
      if (m.profile) {
        setMode("resume");
        autoSearched.current = true;
        profileReq.load(m.profile);
      }
      if (m.query) {
        setQuery(m.query);
        runSearch(m.query, m.kind ?? kind, m.location ?? location, m.sector ?? sector, false);
      }
    },
    onNew: () => {
      setListings(null);
      setSearched(null);
      profileReq.reset();
    },
  });
  const { save } = history;

  async function runSearch(q = query, k = kind, loc = location, sec = sector, record = true) {
    const term = q.trim();
    if (!term) return;
    setSearched({ q: term, kind: k, loc, sector: sec });
    if (record) {
      save(`${sec === "government" ? "Govt" : "Private"} ${k}s · ${term} · ${loc}`, [{ role: "user", content: `${k} search: ${term} in ${loc} (${sec})` }], {
        query: term,
        kind: k,
        location: loc,
        sector: sec,
        profile: mode === "resume" ? profileReq.text : undefined,
      });
    }
    if (sec === "government") {
      setListings(null);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/jobs/search?q=${enc(term)}&type=${k}&location=${enc(loc)}&exp=${exp}`);
      const data = await res.json();
      setListings(data.listings ?? []);
    } catch {
      setListings([]);
    } finally {
      setSearching(false);
    }
  }

  // Resume mode: once the profile is ready, search for the best-fitting role automatically.
  useEffect(() => {
    if (profileReq.status !== "done" || autoSearched.current || !profile?.roles?.length) return;
    autoSearched.current = true;
    const role = profile.roles[0];
    setQuery(role);
    runSearch(role, kind, profile.locations?.[0] || location, "private");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per finished profile
  }, [profileReq.status]);

  const q = searched?.q ?? "";
  const examHint = GOV_EXAMS.find(([re]) => re.test(q))?.[1];

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <ToolHeader
        icon={BriefcaseBusiness}
        title="Jobs & Internships"
        subtitle="Live listings, official portals and resume-matched search"
        actions={<HistoryButton onClick={history.openDrawer} />}
      />
      {history.drawer}

      <div className="mt-7 grid gap-2 rounded-2xl border border-maroon-900/10 bg-maroon-900/[0.04] p-1 sm:w-fit sm:grid-cols-2">
        {(["search", "resume"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-[13.5px] font-semibold transition",
              mode === m ? "bg-maroon-700 text-beige-50 shadow-soft" : "text-ink-600 hover:text-maroon-800",
            )}
          >
            {m === "search" ? <Search className="size-4" /> : <FileUser className="size-4" />}
            {m === "search" ? "Search jobs" : "Match my resume"}
          </button>
        ))}
      </div>

      <Panel className="mt-4">
        {mode === "resume" && (
          <div className="mb-5 rounded-2xl border border-dashed border-maroon-900/20 bg-white/50 p-4">
            <p className="mb-3 text-[13.5px] text-ink-700">Upload your resume — Campus Buddy reads it, picks the roles you fit best and searches for them.</p>
            <div className="flex flex-wrap items-center gap-3">
              <AttachFile upload={upload} label="Upload resume" disabled={profileReq.status === "streaming"} />
              <Button
                size="sm"
                disabled={!upload.doc || profileReq.status === "streaming"}
                loading={profileReq.status === "streaming"}
                onClick={() => {
                  if (!upload.doc) return;
                  autoSearched.current = false;
                  profileReq.start({ document: toPayload(upload.doc) });
                }}
              >
                {profileReq.status !== "streaming" && <Sparkles className="size-3.5" />} Analyse & find jobs
              </Button>
            </div>
            {profileReq.notice && <p className="mt-2 text-[12.5px] font-medium text-maroon-700">{profileReq.notice.message}</p>}
            {profile?.summary && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-3">
                <p className="text-[14px] text-ink-800">{profile.summary}</p>
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-maroon-700 px-2.5 py-0.5 text-[11.5px] font-bold text-beige-50">{profile.experience_level}</span>
                  {(profile.roles ?? []).filter(Boolean).map((r) => (
                    <button
                      key={r}
                      onClick={() => {
                        setQuery(r);
                        runSearch(r);
                      }}
                      className="rounded-full border border-maroon-500/30 bg-maroon-50 px-2.5 py-0.5 text-[12px] font-semibold text-maroon-800 hover:bg-maroon-100"
                    >
                      {r} →
                    </button>
                  ))}
                </div>
                {(profile.skills?.length ?? 0) > 0 && <p className="text-[12.5px] text-ink-500">Skills: {profile.skills!.join(" · ")}</p>}
                {(profile.tips?.length ?? 0) > 0 && (
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {profile.tips!.filter(Boolean).map((t, i) => (
                      <li key={i} className="flex gap-2 rounded-xl bg-gold-300/20 px-3 py-2 text-[12.5px] text-ink-800">
                        <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-gold-500" /> {t}
                      </li>
                    ))}
                  </ul>
                )}
              </motion.div>
            )}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-[12px] font-bold tracking-[0.14em] text-ink-500 uppercase">Sector</p>
            <ChoiceGrid
              layoutId="job-sector"
              columns={2}
              value={sector}
              onChange={setSector}
              options={[
                { value: "private", label: "Private", hint: "Companies & startups" },
                { value: "government", label: "Government", hint: "PSUs & public sector" },
              ]}
            />
          </div>
          <div>
            <p className="mb-2 text-[12px] font-bold tracking-[0.14em] text-ink-500 uppercase">Looking for</p>
            <ChoiceGrid
              layoutId="job-kind"
              columns={2}
              value={kind}
              onChange={setKind}
              options={[
                { value: "internship", label: "Internship", hint: "Students & freshers" },
                { value: "job", label: "Job", hint: "Full-time roles" },
              ]}
            />
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="mt-4 flex flex-col gap-3 md:flex-row"
        >
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-maroon-900/12 bg-white/85 px-4 focus-within:border-maroon-500/50">
            <Search className="size-4 text-ink-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={sector === "government" ? "Field or post — e.g. Electrical engineer, bank PO, teacher" : "Role or skills — e.g. React developer, data analyst"}
              className="min-w-0 flex-1 bg-transparent text-[14.5px] outline-none"
              maxLength={120}
            />
          </label>
          <label className="flex h-12 items-center gap-2 rounded-2xl border border-maroon-900/12 bg-white/85 px-4 md:w-52">
            <MapPin className="size-4 text-ink-400" />
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, India or Remote" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none" maxLength={60} />
          </label>
          {sector === "private" && kind === "job" && (
            <select value={exp} onChange={(e) => setExp(e.target.value)} className="h-12 rounded-2xl border border-maroon-900/12 bg-white/85 px-3 text-[13.5px] font-semibold outline-none">
              <option value="fresher">Fresher</option>
              <option value="experienced">1–5 years</option>
            </select>
          )}
          <Button type="submit" size="lg" disabled={!query.trim()} loading={searching}>
            {!searching && <Search className="size-4" />} Search
          </Button>
        </form>
      </Panel>

      {searched && searched.sector === "private" && (
        <div className="mt-6 space-y-6">
          <Panel>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Live listings</p>
                <h2 className="font-display text-xl font-semibold text-maroon-900">
                  {searching ? "Searching…" : `${listings?.length ?? 0} ${searched.kind === "internship" ? "internships" : "jobs"} for “${searched.q}”`}
                </h2>
              </div>
              <p className="text-[11.5px] text-ink-400">
                Listings via{" "}
                <a href="https://www.themuse.com" target="_blank" rel="noopener noreferrer" className="underline">The Muse</a>
                {" & "}
                <a href="https://jobicy.com" target="_blank" rel="noopener noreferrer" className="underline">Jobicy</a> · Apply opens the original posting
              </p>
            </div>
            {searching ? (
              <div className="grid gap-3 md:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl bg-maroon-900/[0.05]" />
                ))}
              </div>
            ) : listings && listings.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {listings.map((l) => (
                  <div key={l.id} className="flex flex-col rounded-2xl border border-maroon-900/10 bg-white/85 p-4 shadow-soft">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-maroon-50 font-display text-lg font-semibold text-maroon-700">
                        {l.company.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[14.5px] font-bold text-ink-900">{l.title}</p>
                        <p className="flex items-center gap-1.5 truncate text-[12.5px] text-ink-600">
                          <Building2 className="size-3.5 shrink-0" /> {l.company}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" /> <span className="line-clamp-1">{l.location}</span>
                      </span>
                      {l.posted && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" /> {timeAgo(l.posted)}
                        </span>
                      )}
                      {l.salary && <span className="font-semibold text-emerald-700">{l.salary}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {[l.level, ...l.tags].filter(Boolean).slice(0, 4).map((t) => (
                        <span key={t} className="rounded-full bg-maroon-900/[0.05] px-2 py-0.5 text-[10.5px] font-semibold text-ink-600">
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10.5px] text-ink-400">via {l.source}</span>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-700 px-3.5 py-2 text-[12.5px] font-bold text-beige-50 transition hover:bg-maroon-800"
                      >
                        Apply <ArrowUpRight className="size-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 rounded-2xl bg-white/70 px-4 py-3 text-[13.5px] text-ink-600">
                <CircleAlert className="size-4 text-gold-500" /> No live listings matched right now — try broader keywords, a different city, or the portals below (they always show current openings).
              </p>
            )}
          </Panel>

          <Panel>
            <p className="mb-1 text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Search every major portal</p>
            <p className="mb-4 text-[13px] text-ink-500">Each opens a live search for “{searched.q}” in a new tab — apply there directly.</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {privatePortals(searched.q, searched.kind, searched.loc).map((p) => (
                <PortalCard key={p.name} {...p} />
              ))}
            </div>
          </Panel>
        </div>
      )}

      {searched && searched.sector === "government" && (
        <div className="mt-6 space-y-6">
          <Panel>
            <p className="text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Latest notifications</p>
            <h2 className="font-display text-xl font-semibold text-maroon-900">Government {searched.kind === "internship" ? "internships" : "jobs"} for “{searched.q}”</h2>
            {examHint && (
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-gold-300/20 px-4 py-3 text-[13.5px] text-ink-800">
                <Landmark className="mt-0.5 size-4 shrink-0 text-gold-500" /> <span><span className="font-bold">Main routes for this field:</span> {examHint}</span>
              </p>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <PortalCard
                name="Latest recruitment notifications"
                domain="google.com"
                note="Google search · last month"
                url={`https://www.google.com/search?q=${enc(`${searched.q} government ${searched.kind === "internship" ? "internship" : "recruitment"} notification apply online`)}&tbs=qdr:m`}
              />
              <PortalCard name="Official sites only (.gov.in / .nic.in)" domain="india.gov.in" note="Google search on government domains" url={`https://www.google.com/search?q=${enc(`${searched.q} recruitment (site:gov.in OR site:nic.in)`)}&tbs=qdr:m`} />
              {searched.kind === "internship" && (
                <>
                  <PortalCard name="AICTE Internship Portal" domain="internship.aicte-india.org" url="https://internship.aicte-india.org/" note="Government & industry internships" />
                  <PortalCard name="PM Internship Scheme" domain="pminternship.mca.gov.in" url="https://pminternship.mca.gov.in/" note="Paid internships in top companies" />
                  <PortalCard name="NITI Aayog Internship" domain="niti.gov.in" url="https://www.niti.gov.in/internship" note="Policy & research internships" />
                </>
              )}
            </div>
          </Panel>
          <Panel>
            <p className="mb-4 text-[11px] font-bold tracking-[0.18em] text-maroon-500 uppercase">Official recruitment portals</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {GOV_PORTALS.map((p) => (
                <PortalCard key={p.name} {...p} />
              ))}
            </div>
          </Panel>
        </div>
      )}

      {!searched && (
        <p className="mt-10 text-center text-[14px] text-ink-500">
          {searching ? <Loader2 className="mx-auto size-6 animate-spin" /> : "Choose private or government, internship or job, type a role and search — or match your resume."}
        </p>
      )}
    </div>
  );
}
