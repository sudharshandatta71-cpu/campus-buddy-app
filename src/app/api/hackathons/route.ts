import { getApiUserId } from "@/lib/auth";
import { createTTLCache } from "@/lib/cache";

const hackathonsCache = createTTLCache<{ hackathons: Hackathon[]; updatedAt: string; sources: { unstop: number; devfolio: number } }>(8);

export type Hackathon = {
  id: string;
  title: string;
  organiser: string;
  tagline: string;
  mode: "online" | "offline" | "hybrid";
  city: string;
  startsAt: string | null;
  endsAt: string | null;
  regEndsAt: string | null;
  prize: string;
  team: string;
  tags: string[];
  registered: number | null;
  logo: string | null;
  url: string;
  source: "Unstop" | "Devfolio";
};

const UA = { "User-Agent": "Mozilla/5.0 (compatible; CampusBuddy/1.0; student hackathon finder)" };
const strip = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

type UnstopItem = {
  id: number;
  title: string;
  public_url: string;
  region?: string;
  details?: string;
  end_date?: string;
  logoUrl2?: string;
  organisation?: { name?: string; logoUrl?: string };
  address_with_country_logo?: { city?: string; state?: string; country?: { name?: string } } | null;
  prizes?: { cash?: number; currencyCode?: string | null; currency?: string; others?: string }[];
  regnRequirements?: { start_regn_dt?: string; end_regn_dt?: string; min_team_size?: number; max_team_size?: number };
  registerCount?: number;
  filters?: { name?: string; type?: string }[];
  required_skills?: { skill_name?: string; skill?: string }[];
};

async function unstop(): Promise<Hackathon[]> {
  const out: Hackathon[] = [];
  for (let page = 1; page <= 6; page++) {
    try {
      const res = await fetch(`https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&oppstatus=open&per_page=50&page=${page}`, {
        headers: UA,
        signal: AbortSignal.timeout(12_000),
        next: { revalidate: 900 },
      });
      if (!res.ok) break;
      const j = (await res.json()) as { data?: { data?: UnstopItem[]; last_page?: number } };
      const items = j.data?.data ?? [];
      for (const h of items) {
        const country = h.address_with_country_logo?.country?.name;
        if (country && country !== "India" && h.region !== "online") continue;
        const cash = (h.prizes ?? []).reduce((s, p) => s + (p.cash ?? 0), 0);
        const r = h.regnRequirements ?? {};
        out.push({
          id: `unstop-${h.id}`,
          title: h.title,
          organiser: h.organisation?.name ?? "",
          tagline: strip(h.details ?? "").slice(0, 220),
          mode: h.region === "online" ? "online" : h.region === "hybrid" ? "hybrid" : "offline",
          city: [h.address_with_country_logo?.city, h.address_with_country_logo?.state].filter(Boolean).join(", "),
          startsAt: r.start_regn_dt ?? null,
          endsAt: h.end_date ?? null,
          regEndsAt: r.end_regn_dt ?? null,
          prize: cash ? `${inr(cash)} in prizes` : (h.prizes ?? []).find((p) => p.others)?.others?.slice(0, 60) ?? "",
          team: r.min_team_size && r.max_team_size ? (r.min_team_size === r.max_team_size ? `${r.min_team_size}` : `${r.min_team_size}–${r.max_team_size}`) : "",
          tags: [...new Set([...(h.required_skills ?? []).map((s) => s.skill_name ?? s.skill ?? ""), ...(h.filters ?? []).filter((f) => f.type !== "eligible").map((f) => f.name ?? "")])]
            .filter((t) => t && t.length < 30)
            .slice(0, 5),
          registered: h.registerCount ?? null,
          logo: h.logoUrl2 || h.organisation?.logoUrl || null,
          url: `https://unstop.com/${h.public_url}`,
          source: "Unstop",
        });
      }
      if (!items.length || page >= (j.data?.last_page ?? 1)) break;
    } catch {
      break;
    }
  }
  return out;
}

type DevfolioItem = {
  uuid: string;
  name: string;
  slug: string;
  tagline?: string;
  is_online?: boolean;
  city?: string | null;
  location?: string | null;
  starts_at?: string;
  ends_at?: string;
  team_min?: number;
  team_size?: number;
  participants_count?: number;
  themes?: { theme?: { name?: string }; name?: string }[];
  prizes?: { name?: string; amount?: number }[];
  hackathon_setting?: { reg_ends_at?: string; logo?: string; external_apply_url?: string | null; subdomain?: string };
};

async function devfolio(): Promise<Hackathon[]> {
  const kinds = ["application_open", "upcoming"];
  const lists = await Promise.all(
    kinds.map(async (type) => {
      try {
        const res = await fetch("https://api.devfolio.co/api/search/hackathons", {
          method: "POST",
          headers: { ...UA, "Content-Type": "application/json" },
          body: JSON.stringify({ type, from: 0, size: 60 }),
          signal: AbortSignal.timeout(12_000),
          next: { revalidate: 900 },
        });
        if (!res.ok) return [];
        const j = (await res.json()) as { hits?: { hits?: { _source: DevfolioItem }[] } };
        return (j.hits?.hits ?? []).map((x) => x._source);
      } catch {
        return [];
      }
    }),
  );
  return lists.flat().map((h) => {
    const s = h.hackathon_setting ?? {};
    const prize = (h.prizes ?? []).reduce((sum, p) => sum + (p.amount ?? 0), 0);
    return {
      id: `devfolio-${h.uuid}`,
      title: h.name,
      organiser: "",
      tagline: h.tagline ?? "",
      mode: h.is_online ? "online" : "offline",
      city: h.city ?? h.location ?? "",
      startsAt: h.starts_at ?? null,
      endsAt: h.ends_at ?? null,
      regEndsAt: s.reg_ends_at ?? null,
      prize: prize ? `${inr(prize)} in prizes` : (h.prizes ?? []).length ? `${h.prizes!.length} prize${h.prizes!.length > 1 ? "s" : ""}` : "",
      team: h.team_min && h.team_size ? (h.team_min === h.team_size ? `${h.team_size}` : `${h.team_min}–${h.team_size}`) : "",
      tags: (h.themes ?? []).map((t) => t.theme?.name ?? t.name ?? "").filter(Boolean).slice(0, 5),
      registered: h.participants_count ?? null,
      logo: s.logo ?? null,
      url: s.external_apply_url || `https://${s.subdomain || h.slug}.devfolio.co/`,
      source: "Devfolio",
    } satisfies Hackathon;
  });
}

/** Open and upcoming hackathons in India from Unstop and Devfolio (cached for 15 minutes). */
export async function GET() {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const payload = await hackathonsCache.getOrLoad(
    "all",
    15 * 60_000,
    async () => {
      const [a, b] = await Promise.all([unstop(), devfolio()]);
      const now = Date.now();
      const seen = new Set<string>();
      const all = [...a, ...b].filter((h) => {
        const key = h.title.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (seen.has(key)) return false;
        seen.add(key);
        return !h.regEndsAt || new Date(h.regEndsAt).getTime() > now;
      });
      all.sort((x, y) => (x.regEndsAt ? new Date(x.regEndsAt).getTime() : Infinity) - (y.regEndsAt ? new Date(y.regEndsAt).getTime() : Infinity));
      return { hackathons: all, updatedAt: new Date().toISOString(), sources: { unstop: a.length, devfolio: b.length } };
    },
    (v) => v.hackathons.length > 0,
  );
  return Response.json(payload);
}
