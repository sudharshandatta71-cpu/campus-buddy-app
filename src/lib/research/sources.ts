import "server-only";
import { createTTLCache } from "@/lib/cache";

const sourcesCache = createTTLCache<Source[]>(200);
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "openalex.org";
  }
};

export type Source = {
  n: number;
  title: string;
  url: string;
  site: string;
  kind: "encyclopedia" | "paper" | "preprint";
  year?: number;
  authors?: string;
  citations?: number;
  excerpt: string;
};

const UA = { "User-Agent": "CampusBuddy/1.0 (educational research assistant)" };

async function getJson<T>(url: string, ms = 7000): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

async function wikipedia(query: string): Promise<Omit<Source, "n">[]> {
  type Page = { title: string; extract?: string; fullurl: string; index: number };
  const data = await getJson<{ query?: { pages?: Record<string, Page> } }>(
    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=4&prop=extracts|info&inprop=url&explaintext=1&exintro=1&exlimit=max&format=json&origin=*`,
  );
  return Object.values(data?.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .filter((p) => p.extract && p.extract.length > 120)
    .map((p) => ({
      title: p.title,
      url: p.fullurl,
      site: "wikipedia.org",
      kind: "encyclopedia" as const,
      excerpt: p.extract!.replace(/\n{2,}/g, "\n").slice(0, 2800),
    }));
}

async function openAlex(query: string): Promise<Omit<Source, "n">[]> {
  type Work = {
    title: string;
    doi?: string;
    id: string;
    publication_year?: number;
    cited_by_count?: number;
    abstract_inverted_index?: Record<string, number[]> | null;
    authorships?: { author: { display_name: string } }[];
    primary_location?: { landing_page_url?: string; source?: { display_name?: string } | null } | null;
  };
  const data = await getJson<{ results?: Work[] }>(
    `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=8&filter=has_abstract:true&sort=relevance_score:desc&select=id,title,doi,publication_year,cited_by_count,abstract_inverted_index,authorships,primary_location`,
  );
  return (data?.results ?? [])
    .map((w) => {
      const words: string[] = [];
      Object.entries(w.abstract_inverted_index ?? {}).forEach(([word, positions]) => positions.forEach((p) => (words[p] = word)));
      const abstract = words.join(" ").trim();
      const url = w.doi || w.primary_location?.landing_page_url || w.id;
      const authors = (w.authorships ?? []).slice(0, 3).map((a) => a.author.display_name);
      return {
        title: w.title,
        url,
        site: w.primary_location?.source?.display_name || hostOf(url),
        kind: "paper" as const,
        year: w.publication_year,
        citations: w.cited_by_count,
        authors: authors.join(", ") + ((w.authorships?.length ?? 0) > 3 ? " et al." : ""),
        excerpt: abstract.slice(0, 2000),
      };
    })
    .filter((s) => s.title && s.excerpt.length > 120)
    .slice(0, 5);
}

async function arxiv(query: string): Promise<Omit<Source, "n">[]> {
  try {
    const res = await fetch(
      `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&max_results=4&sortBy=relevance`,
      { headers: UA, signal: AbortSignal.timeout(7000) },
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const tag = (entry: string, name: string) =>
      entry.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]?.replace(/\s+/g, " ").trim() ?? "";
    return xml
      .split("<entry>")
      .slice(1)
      .map((entry) => {
        const authors = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => m[1].trim());
        return {
          title: tag(entry, "title"),
          url: tag(entry, "id").replace(/^http:/, "https:"),
          site: "arxiv.org",
          kind: "preprint" as const,
          year: Number(tag(entry, "published").slice(0, 4)) || undefined,
          authors: authors.slice(0, 3).join(", ") + (authors.length > 3 ? " et al." : ""),
          excerpt: tag(entry, "summary").slice(0, 1800),
        };
      })
      .filter((s) => s.title && s.excerpt);
  } catch {
    return [];
  }
}

/** Gathers sources from several open scholarly APIs in parallel and numbers them (cached 15m). */
export async function gatherSources(query: string): Promise<Source[]> {
  const q = query.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!q) return [];
  return sourcesCache.getOrLoad(
    q.toLowerCase(),
    15 * 60_000,
    async () => {
      const [wiki, papers, preprints] = await Promise.all([wikipedia(q), openAlex(q), arxiv(q)]);
      const seen = new Set<string>();
      const merged: Omit<Source, "n">[] = [];
      for (let i = 0; i < 5; i++) {
        for (const list of [wiki, papers, preprints]) {
          const s = list[i];
          const key = s?.title.toLowerCase();
          if (s && key && !seen.has(key)) {
            seen.add(key);
            merged.push(s);
          }
        }
      }
      return merged.slice(0, 12).map((s, i) => ({ ...s, n: i + 1 }));
    },
    (v) => v.length > 0,
  );
}

export function sourcesContext(sources: Source[]) {
  return sources
    .map(
      (s) =>
        `[${s.n}] ${s.title}${s.year ? ` (${s.year})` : ""}${s.authors ? ` — ${s.authors}` : ""} · ${s.site}${
          s.citations ? ` · cited by ${s.citations}` : ""
        }\n${s.excerpt}`,
    )
    .join("\n\n");
}
