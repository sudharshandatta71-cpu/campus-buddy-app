// Builds the Programming Arena catalogue: 750 easy, 750 medium and 750 hard problems across 25 DSA topics.
// Only titles/summaries/tags are stored here — full statements and hidden tests are generated (and verified
// by running a reference solution) the first time a problem is opened.
//
// Usage:  node scripts/seed-arena.mjs            (resumes: skips topic/difficulty batches already saved)
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

const root = path.resolve(import.meta.dirname, "..");
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

export const TOPICS = [
  "Arrays",
  "Strings",
  "Hash Tables",
  "Two Pointers",
  "Sliding Window",
  "Prefix Sums",
  "Sorting",
  "Binary Search",
  "Stacks",
  "Queues & Deques",
  "Linked Lists",
  "Recursion & Backtracking",
  "Binary Trees",
  "Binary Search Trees",
  "Heaps & Priority Queues",
  "Graphs (BFS & DFS)",
  "Shortest Paths",
  "Union-Find",
  "Greedy",
  "Dynamic Programming",
  "Bit Manipulation",
  "Math & Number Theory",
  "Matrices & Grids",
  "Tries & String Matching",
  "Intervals & Simulation",
];
const PER_BATCH = 30; // 25 topics × 30 = 750 per difficulty
const DIFFS = ["easy", "medium", "hard"];
const CACHE = path.join(root, "scripts", ".arena-batches.json");
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};

const schema = {
  type: "object",
  properties: {
    problems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          summary: { type: "string" },
          tags: { type: "array", items: { type: "string" } },
        },
        required: ["title", "summary", "tags"],
      },
    },
  },
  required: ["problems"],
};

const LEVEL = {
  easy: "EASY (one core idea, direct implementation, O(n) or O(n log n), suitable for beginners)",
  medium: "MEDIUM (needs a known technique applied with care, typical product-company interview level)",
  hard: "HARD (combines two or more techniques or needs an advanced algorithm/optimisation, competitive-programming level)",
};

async function batch(topic, diff, avoid) {
  const prompt = `Create ${PER_BATCH + 4} distinct ${LEVEL[diff]} coding problems on the topic "${topic}" for a LeetCode-style practice platform for B.Tech students.

Rules:
- Every problem must be solvable as a standalone program that reads standard input and prints one deterministic correct output (no "return any valid answer" problems; if several answers exist, define a unique one such as the lexicographically smallest).
- Original, descriptive titles of 2–7 words (classic problem names like "Two Sum" or "Longest Common Subsequence" are fine). No numbering.
- summary: one clear sentence describing exactly what to compute.
- tags: 2–4 short technique tags (e.g. "hashing", "dp", "bfs").
- All problems must be different from each other${avoid.length ? ` and from these existing titles: ${avoid.slice(-120).join("; ")}` : ""}.`;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        contents: prompt,
        config: {
          temperature: 0.9,
          maxOutputTokens: 8000,
          thinkingConfig: { thinkingLevel: "MINIMAL" },
          responseMimeType: "application/json",
          responseJsonSchema: schema,
        },
      });
      const list = JSON.parse(res.text).problems.filter((p) => p.title && p.summary);
      if (list.length >= PER_BATCH) return list;
    } catch (err) {
      console.warn(`  retry ${topic}/${diff}: ${String(err.message ?? err).slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
    }
  }
  throw new Error(`Failed batch ${topic}/${diff}`);
}

const jobs = DIFFS.flatMap((d) => TOPICS.map((t) => ({ t, d, key: `${d}|${t}` }))).filter((j) => !cache[j.key]);
console.log(`${jobs.length} batches to generate`);
let done = 0;
async function worker() {
  while (jobs.length) {
    const j = jobs.shift();
    const avoid = Object.entries(cache)
      .filter(([k]) => k.startsWith(j.d))
      .flatMap(([, v]) => v.map((p) => p.title));
    cache[j.key] = await batch(j.t, j.d, avoid);
    fs.writeFileSync(CACHE, JSON.stringify(cache));
    console.log(`✓ ${++done} ${j.key} (${cache[j.key].length})`);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);

// Deduplicate within each difficulty, keep exactly PER_BATCH per topic, then interleave with a seeded shuffle.
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Top up any topic that lost problems to duplicates (titles must be unique within a difficulty).
for (let round = 0; round < 6; round++) {
  const seenD = new Set(); // titles are unique across the whole catalogue
  const short = [];
  for (const d of DIFFS) {
    for (const t of TOPICS) {
      let kept = 0;
      for (const p of cache[`${d}|${t}`]) {
        const k = norm(p.title);
        if (kept < PER_BATCH && !seenD.has(k)) {
          seenD.add(k);
          kept++;
        }
      }
      if (kept < PER_BATCH) short.push([d, t]);
    }
  }
  if (!short.length) break;
  console.log(`Topping up: ${short.map(([d, t]) => `${d}/${t}`).join(", ")}`);
  for (const [d, t] of short) {
    const extra = await batch(t, d, [...seenD]);
    cache[`${d}|${t}`].push(...extra);
    fs.writeFileSync(CACHE, JSON.stringify(cache));
  }
}
const seen = new Set();
const all = [];
for (const d of DIFFS) {
  for (const t of TOPICS) {
    let kept = 0;
    for (const p of cache[`${d}|${t}`]) {
      const k = norm(p.title);
      if (kept >= PER_BATCH || seen.has(k)) continue;
      seen.add(k);
      kept++;
      all.push({ title: p.title.trim().replace(/\s+/g, " ").slice(0, 90), summary: p.summary.trim().slice(0, 300), tags: p.tags.slice(0, 4).map((x) => x.toLowerCase().slice(0, 30)), topic: t, difficulty: d });
    }
    if (kept < PER_BATCH) console.warn(`! only ${kept} unique for ${d}/${t}`);
  }
}
let seed = 20261014;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
for (let i = all.length - 1; i > 0; i--) {
  const k = Math.floor(rand() * (i + 1));
  [all[i], all[k]] = [all[k], all[i]];
}
const slugs = new Set();
const rows = all.map((p, i) => {
  let slug = norm(p.title).replace(/ /g, "-") || `problem-${i + 1}`;
  while (slugs.has(slug)) slug += `-${i + 1}`;
  slugs.add(slug);
  return { id: i + 1, slug, ...p };
});
const counts = DIFFS.map((d) => `${d}=${rows.filter((r) => r.difficulty === d).length}`).join(" ");
console.log(`Saving ${rows.length} problems (${counts})`);
// Problems are renumbered on a re-run, so start clean while no problem has been prepared yet.
const { count: prepared } = await db.from("arena_problem_details").select("problem_id", { count: "exact", head: true });
if (!prepared) {
  const { error } = await db.from("arena_problems").delete().gte("id", 0);
  if (error) throw error;
}
for (let i = 0; i < rows.length; i += 500) {
  const { error } = await db.from("arena_problems").upsert(rows.slice(i, i + 500), { onConflict: "id" });
  if (error) throw error;
}
console.log("Done.");
