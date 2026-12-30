import { getApiUserId } from "@/lib/auth";
import { createTTLCache } from "@/lib/cache";
import { BTECH_SCOPE } from "@/lib/library/catalog";

const UA = { "User-Agent": "CampusBuddy/1.0 (student e-library)" };
const countCache = createTTLCache<number | null>(100);
const payloadCache = createTTLCache<{ total: number | null; free: number | null; subjects: Record<string, number | null> }>(40);

async function count(q: string) {
  return countCache.getOrLoad(
    q,
    24 * 3600_000,
    async () => {
      try {
        const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=0`, {
          headers: UA,
          signal: AbortSignal.timeout(10_000),
          next: { revalidate: 86_400 },
        });
        return res.ok ? ((await res.json()).numFound as number) : null;
      } catch {
        return null;
      }
    },
    (v) => v !== null,
  );
}

/** Book counts per subject (and for the whole B.Tech catalogue), cached for a day. */
export async function GET(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const subjects = (new URL(request.url).searchParams.get("subjects") ?? "")
    .split("|")
    .map((s) => s.trim().replace(/"/g, ""))
    .filter(Boolean)
    .slice(0, 20);

  const key = subjects.join("|");
  const payload = await payloadCache.getOrLoad(key, 6 * 3600_000, async () => {
    const [total, free, ...each] = await Promise.all([
      count(BTECH_SCOPE),
      count(`${BTECH_SCOPE} ebook_access:public`),
      ...subjects.map((s) => count(`${s} ${BTECH_SCOPE}`)),
    ]);
    return { total, free, subjects: Object.fromEntries(subjects.map((s, i) => [s, each[i]])) };
  });
  return Response.json(payload);
}
