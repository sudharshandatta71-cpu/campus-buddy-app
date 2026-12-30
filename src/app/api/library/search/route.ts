import { getApiUserId } from "@/lib/auth";
import { createTTLCache } from "@/lib/cache";
import { BTECH_SCOPE } from "@/lib/library/catalog";

const libraryCache = createTTLCache<{ total: number; page: number; books: Book[] }>(250);

export type Book = {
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

const UA = { "User-Agent": "CampusBuddy/1.0 (student e-library; contact via app)" };
const FIELDS = "key,title,author_name,first_publish_year,cover_i,ebook_access,ia,edition_count,number_of_pages_median,subject";

/** Searches Open Library, scoped to B.Tech subjects unless a subject is chosen. */
export async function GET(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const p = new URL(request.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 160);
  const subject = (p.get("subject") ?? "").trim().slice(0, 100);
  const access = p.get("access") ?? "all";
  const page = Math.max(1, Math.min(50, Number(p.get("page")) || 1));
  const sort = p.get("sort");

  const terms: string[] = [];
  if (subject) terms.push(`subject:"${subject.replace(/"/g, "")}"`, q ? q : "");
  else if (q) terms.push(q, BTECH_SCOPE);
  else terms.push(BTECH_SCOPE);
  if (access === "free") terms.push("ebook_access:public");

  const params = new URLSearchParams({ q: terms.filter(Boolean).join(" "), fields: FIELDS, limit: "24", page: String(page) });
  if (access === "readable") params.set("has_fulltext", "true");
  if (sort === "new") params.set("sort", "new");
  if (sort === "editions") params.set("sort", "editions");

  try {
    const cacheKey = params.toString();
    const payload = await libraryCache.getOrLoad(cacheKey, 3600_000, async () => {
      const res = await fetch(`https://openlibrary.org/search.json?${params}`, { headers: UA, signal: AbortSignal.timeout(12_000), next: { revalidate: 3600 } });
      if (!res.ok) throw new Error("BUSY");
      type Doc = {
        key: string;
        title: string;
        author_name?: string[];
        first_publish_year?: number;
        cover_i?: number;
        ebook_access?: Book["access"];
        ia?: string[];
        edition_count?: number;
        number_of_pages_median?: number;
        subject?: string[];
      };
      const data = (await res.json()) as { numFound: number; docs: Doc[] };
      const books: Book[] = data.docs.map((d) => ({
        key: d.key,
        title: d.title,
        authors: (d.author_name ?? []).slice(0, 3),
        year: d.first_publish_year,
        cover: d.cover_i,
        access: d.ebook_access ?? "no_ebook",
        ia: d.ia?.[0],
        editions: d.edition_count ?? 1,
        pages: d.number_of_pages_median,
        subjects: (d.subject ?? []).slice(0, 4),
      }));
      return { total: data.numFound, page, books };
    });
    return Response.json(payload);
  } catch (e) {
    if (e instanceof Error && e.message === "BUSY") {
      return Response.json({ error: "The library is busy — please try again." }, { status: 502 });
    }
    return Response.json({ error: "The library is unreachable right now — please try again." }, { status: 504 });
  }
}
