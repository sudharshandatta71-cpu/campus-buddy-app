import { getApiUserId } from "@/lib/auth";
import { createTTLCache } from "@/lib/cache";

export type Listing = {
  id: string;
  title: string;
  company: string;
  location: string;
  level: string;
  posted: string;
  url: string;
  source: "The Muse" | "Jobicy" | "Remotive" | "Arbeitnow" | "Adzuna";
  salary?: string;
  tags: string[];
};

const jobsCache = createTTLCache<{ listings: Listing[]; adzuna: boolean }>(200);

const UA = { "User-Agent": "CampusBuddy/1.0 (student job search)" };

const MUSE_CITIES: Record<string, string> = {
  bengaluru: "Bengaluru, India",
  bangalore: "Bengaluru, India",
  hyderabad: "Hyderabad, India",
  pune: "Pune, India",
  mumbai: "Mumbai, India",
  chennai: "Chennai, India",
  delhi: "New Delhi, India",
  "new delhi": "New Delhi, India",
  gurgaon: "Gurgaon, India",
  gurugram: "Gurgaon, India",
  noida: "Noida, India",
  kolkata: "Kolkata, India",
  ahmedabad: "Ahmedabad, India",
};
const MUSE_INDIA = ["Bengaluru, India", "Hyderabad, India", "Pune, India", "Mumbai, India", "Chennai, India", "New Delhi, India", "Gurgaon, India", "Noida, India"];

function museCategory(q: string) {
  const s = q.toLowerCase();
  if (/data|analyst|machine learning|\bml\b|\bai\b|scientist/.test(s)) return ["Data and Analytics", "Data Science"];
  if (/design|\bui\b|\bux\b/.test(s)) return ["Design and UX"];
  if (/product manag/.test(s)) return ["Product Management", "Product"];
  if (/devops|cloud|\bsre\b|network|support|system admin/.test(s)) return ["IT", "Software Engineering"];
  if (/market|seo|content/.test(s)) return ["Marketing", "Advertising and Marketing"];
  if (/sales|business development/.test(s)) return ["Sales"];
  if (/finance|account/.test(s)) return ["Accounting and Finance"];
  if (/develop|engineer|software|program|react|java|python|node|web|backend|frontend|full ?stack|android|ios|\bsde\b/.test(s)) {
    return ["Software Engineering", "Software Engineer"];
  }
  return [];
}

const STOP = new Set(["and", "or", "the", "in", "for", "job", "jobs", "internship", "intern", "a", "an", "of"]);
const words = (q: string) =>
  q
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));

const relevance = (text: string, q: string) => {
  const t = text.toLowerCase();
  return words(q).reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
};

async function muse(q: string, type: string, location: string, exp: string): Promise<Listing[]> {
  const params = new URLSearchParams();
  const loc = location.toLowerCase().trim();
  if (loc === "remote") params.append("location", "Flexible / Remote");
  else if (MUSE_CITIES[loc]) params.append("location", MUSE_CITIES[loc]);
  else MUSE_INDIA.forEach((l) => params.append("location", l));
  if (type === "internship") params.append("level", "Internship");
  else if (exp === "fresher") params.append("level", "Entry Level");
  else ["Entry Level", "Mid Level"].forEach((l) => params.append("level", l));
  const categories = museCategory(q);
  categories.forEach((c) => params.append("category", c));

  type MuseJob = {
    id: number;
    name: string;
    company: { name: string };
    locations: { name: string }[];
    levels: { name: string }[];
    categories: { name: string }[];
    publication_date: string;
    refs: { landing_page: string };
  };
  const pages = await Promise.all(
    [0, 1, 2, 3].map(async (page) => {
      try {
        const res = await fetch(`https://www.themuse.com/api/public/jobs?page=${page}&${params}`, {
          headers: UA,
          signal: AbortSignal.timeout(8000),
          next: { revalidate: 1800 },
        });
        return res.ok ? (((await res.json()).results ?? []) as MuseJob[]) : [];
      } catch {
        return [];
      }
    }),
  );
  return pages
    .flat()
    .map((j) => ({
      score: relevance(`${j.name} ${j.categories.map((c) => c.name).join(" ")}`, q),
      job: {
        id: `muse-${j.id}`,
        title: j.name,
        company: j.company.name,
        location: j.locations.map((l) => l.name).join(" · ") || "—",
        level: j.levels.map((l) => l.name).join(", "),
        posted: j.publication_date,
        url: j.refs.landing_page,
        source: "The Muse" as const,
        tags: j.categories.map((c) => c.name).slice(0, 3),
      },
    }))
    .filter((x) => x.score > 0 || categories.length > 0)
    .sort((a, b) => b.score - a.score || +new Date(b.job.posted) - +new Date(a.job.posted))
    .map((x) => x.job);
}

async function jobicy(q: string): Promise<Listing[]> {
  const tag = words(q).slice(0, 3).join(" ") || "developer";
  try {
    const res = await fetch(`https://jobicy.com/api/v2/remote-jobs?count=30&tag=${encodeURIComponent(tag)}`, {
      headers: UA,
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    });
    if (!res.ok) return [];
    type J = {
      id: number;
      url: string;
      jobTitle: string;
      companyName: string;
      jobGeo: string;
      jobLevel: string;
      jobType: string[] | string;
      pubDate: string;
      annualSalaryMin?: number;
      annualSalaryMax?: number;
      salaryCurrency?: string;
    };
    return (((await res.json()).jobs ?? []) as J[]).map((j) => ({
      id: `jobicy-${j.id}`,
      title: j.jobTitle,
      company: j.companyName,
      location: `Remote · ${j.jobGeo}`,
      level: j.jobLevel,
      posted: j.pubDate,
      url: j.url,
      source: "Jobicy" as const,
      salary: j.annualSalaryMin
        ? `${j.salaryCurrency ?? ""} ${j.annualSalaryMin.toLocaleString()}–${(j.annualSalaryMax ?? j.annualSalaryMin).toLocaleString()} / yr`
        : undefined,
      tags: (Array.isArray(j.jobType) ? j.jobType : [j.jobType]).filter(Boolean).slice(0, 2),
    }));
  } catch {
    return [];
  }
}

async function adzuna(q: string, type: string, location: string): Promise<Listing[]> {
  const id = process.env.ADZUNA_APP_ID;
  const key = process.env.ADZUNA_APP_KEY;
  if (!id || !key) return [];
  const what = type === "internship" ? `${q} intern` : q;
  const where = location && !/^(india|remote)$/i.test(location) ? `&where=${encodeURIComponent(location)}` : "";
  try {
    const res = await fetch(
      `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${id}&app_key=${key}&results_per_page=40&what=${encodeURIComponent(what)}${where}&sort_by=date&content-type=application/json`,
      { signal: AbortSignal.timeout(8000), next: { revalidate: 1800 } },
    );
    if (!res.ok) return [];
    type A = {
      id: string;
      title: string;
      company: { display_name: string };
      location: { display_name: string };
      created: string;
      redirect_url: string;
      salary_min?: number;
      salary_max?: number;
      contract_time?: string;
      category?: { label: string };
    };
    return (((await res.json()).results ?? []) as A[]).map((j) => ({
      id: `adzuna-${j.id}`,
      title: j.title.replace(/<\/?strong>/g, ""),
      company: j.company.display_name,
      location: j.location.display_name,
      level: j.contract_time?.replace("_", " ") ?? "",
      posted: j.created,
      url: j.redirect_url,
      source: "Adzuna" as const,
      salary: j.salary_min
        ? `₹${Math.round(j.salary_min).toLocaleString("en-IN")}${j.salary_max ? `–₹${Math.round(j.salary_max).toLocaleString("en-IN")}` : ""} / yr`
        : undefined,
      tags: j.category?.label ? [j.category.label] : [],
    }));
  } catch {
    return [];
  }
}

async function remotive(q: string): Promise<Listing[]> {
  try {
    const res = await fetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=25`, {
      headers: UA,
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    });
    if (!res.ok) return [];
    type R = { id: number; url: string; title: string; company_name: string; candidate_required_location?: string; job_type?: string; publication_date: string; salary?: string; category?: string };
    return (((await res.json()).jobs ?? []) as R[]).map((j) => ({
      id: `remotive-${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location ? `Remote · ${j.candidate_required_location}` : "Remote",
      level: (j.job_type ?? "").replace(/_/g, " "),
      posted: j.publication_date,
      url: j.url,
      source: "Remotive" as const,
      salary: j.salary || undefined,
      tags: j.category ? [j.category] : [],
    }));
  } catch {
    return [];
  }
}

async function arbeitnow(q: string): Promise<Listing[]> {
  try {
    const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
      headers: UA,
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    });
    if (!res.ok) return [];
    type A = { slug: string; company_name: string; title: string; remote?: boolean; url: string; tags?: string[]; job_types?: string[]; location?: string; created_at: number };
    const items = ((await res.json()).data ?? []) as A[];
    return items
      .map((j) => ({
        score: relevance(`${j.title} ${(j.tags ?? []).join(" ")}`, q),
        job: {
          id: `arbeitnow-${j.slug}`,
          title: j.title,
          company: j.company_name,
          location: j.remote ? `Remote${j.location ? ` · ${j.location}` : ""}` : j.location || "—",
          level: (j.job_types ?? []).join(", "),
          posted: new Date(j.created_at * 1000).toISOString(),
          url: j.url,
          source: "Arbeitnow" as const,
          tags: (j.tags ?? []).slice(0, 3),
        },
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 25)
      .map((x) => x.job);
  } catch {
    return [];
  }
}

/** Live private-sector listings aggregated from free job APIs (cached 10 minutes). */
export async function GET(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const p = new URL(request.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 120);
  const type = p.get("type") === "internship" ? "internship" : "job";
  const location = (p.get("location") ?? "India").trim().slice(0, 60) || "India";
  const exp = (p.get("exp") ?? "").slice(0, 20);
  if (!q) return Response.json({ listings: [] });

  const cacheKey = `${q.toLowerCase()}|${type}|${location.toLowerCase()}|${exp}`;
  const payload = await jobsCache.getOrLoad(
    cacheKey,
    10 * 60_000,
    async () => {
      const [a, m, j, rem, arb] = await Promise.all([
        adzuna(q, type, location),
        muse(q, type, location, exp),
        location.toLowerCase() === "remote" || type === "job" ? jobicy(q) : Promise.resolve([]),
        remotive(type === "internship" ? `${q} intern` : q),
        arbeitnow(q),
      ]);
      const seen = new Set<string>();
      const listings = [...a, ...rem, ...j, ...arb, ...m].filter((l) => {
        const k = `${l.title}|${l.company}`.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      return { listings: listings.slice(0, 80), adzuna: Boolean(process.env.ADZUNA_APP_ID) };
    },
    (v) => v.listings.length > 0,
  );
  return Response.json(payload);
}
