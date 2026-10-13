import { getApiUserId } from "@/lib/auth";
import { BTECH_SCOPE } from "@/lib/library/catalog";

const UA = { "User-Agent": "CampusBuddy/1.0 (student e-library)" };

async function count(q: string) {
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
}

/** Book counts per subject (and for the whole B.Tech catalogue), cached for a day. */
export async function GET(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const subjects = (new URL(request.url).searchParams.get("subjects") ?? "")
    .split("|")
    .map((s) => s.trim().replace(/"/g, ""))
    .filter(Boolean)
    .slice(0, 20);

  const [total, free, ...each] = await Promise.all([
    count(BTECH_SCOPE),
    count(`${BTECH_SCOPE} ebook_access:public`),
    ...subjects.map((s) => count(`${s} ${BTECH_SCOPE}`)),
  ]);
  return Response.json({ total, free, subjects: Object.fromEntries(subjects.map((s, i) => [s, each[i]])) });
}
