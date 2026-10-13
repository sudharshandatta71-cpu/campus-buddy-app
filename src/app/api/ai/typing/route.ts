import { getApiUserId } from "@/lib/auth";
import { generateGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini";

/** Target speed for each level: the passage is sized so a typist at this speed just finishes in time. */
const TYPING_LEVELS = {
  easy: { wpm: 30, style: "very simple, common everyday words (mostly 3–6 letters), short sentences, only full stops and commas, no numbers or symbols" },
  medium: { wpm: 45, style: "natural sentences with varied everyday and academic vocabulary, capital letters, commas, full stops, an occasional question mark, apostrophe or number" },
  hard: { wpm: 65, style: "rich, complex vocabulary, long sentences, mixed punctuation (; : — ( ) \" ' ?), numbers, percentages and a few technical terms or proper nouns" },
} as const;

const TOPICS = [
  "space exploration", "the history of computers", "rainforests", "healthy study habits", "the ocean", "Indian festivals", "renewable energy",
  "artificial intelligence", "ancient civilisations", "the human brain", "cricket", "volcanoes", "music", "the internet", "photography",
  "mountains", "climate change", "famous inventors", "the solar system", "teamwork", "cooking", "trains and railways", "wildlife",
  "cities of the future", "robotics", "friendship", "reading books", "electric vehicles", "time management", "the monsoon",
];

// Offline fallback so the test always works.
const FALLBACK: Record<keyof typeof TYPING_LEVELS, string[]> = {
  easy: [
    "The sun was warm and the sky was blue. We went to the park to play a game. My friend ran fast and I tried to keep up with him. We sat under a big tree and ate some fruit. The birds sang in the trees and the wind was soft and cool. It was a good day to be outside with friends.",
    "Learning to type is like learning to ride a bike. At first it feels slow and hard, but each day it gets a bit easier. Keep your eyes on the screen and your hands on the keys. Do not rush. Speed will come with time and practice, so be kind to yourself and keep going.",
  ],
  medium: [
    "Every great project starts with a simple idea. Engineers sketch rough plans, test small parts and learn from every mistake they make along the way. It's rarely a straight path; most breakthroughs come after weeks of quiet, patient work. What matters is curiosity, steady effort and the courage to try again.",
    "Libraries have always been more than buildings full of books. For centuries they have been places where students, writers and dreamers gather to explore new ideas. Today, many libraries offer free internet access, study rooms and digital collections that anyone can use from home.",
  ],
  hard: [
    "In 1969, roughly 600 million people watched as Apollo 11's lunar module touched down on the Sea of Tranquility; the guidance computer aboard had just 4 KB of erasable memory — less than a modern calculator. Nevertheless, its ingenious priority-scheduling design (developed at MIT) prevented a mission-ending overload during the final descent.",
    "Photosynthesis, the biochemical process by which chlorophyll-bearing organisms convert light energy into chemical energy, sustains virtually every food web on Earth. Remarkably, only about 1–2% of incident sunlight is actually captured; yet that fraction produces an estimated 100 billion tonnes of biomass annually.",
  ],
};

function fit(text: string, words: number) {
  const out: string[] = [];
  const src = text.split(/\s+/).filter(Boolean);
  while (out.length < words) out.push(...src);
  let cut = out.slice(0, words).join(" ");
  if (!/[.!?]$/.test(cut)) cut = cut.replace(/[,;:—-]?$/, ".");
  return cut;
}

/** Generates a fresh passage matched to the difficulty and the time limit. */
export async function POST(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { difficulty?: string; minutes?: number; topic?: string };
  const level = (["easy", "medium", "hard"].includes(body.difficulty ?? "") ? body.difficulty : "easy") as keyof typeof TYPING_LEVELS;
  const minutes = Math.min(10, Math.max(1, Math.round(Number(body.minutes) || 1)));
  const words = Math.round(TYPING_LEVELS[level].wpm * minutes * 1.1);
  const topic = (body.topic ?? "").trim().slice(0, 60) || TOPICS[Math.floor(Math.random() * TOPICS.length)];

  if (isGeminiConfigured()) {
    try {
      const r = await generateGeminiJson<{ title: string; text: string }>({
        system:
          "You write passages for a typing speed test. Output plain prose only: no markdown, no line breaks, no lists, no emojis, no special Unicode except the em dash (—) when the style allows it. Use straight quotes.",
        prompt: `Write one coherent, interesting passage about "${topic}" of about ${words} words (between ${Math.round(words * 0.95)} and ${Math.round(words * 1.1)} words).
Style: ${TYPING_LEVELS[level].style}.
Return a short "title" and the passage as "text".`,
        schema: { type: "object", properties: { title: { type: "string" }, text: { type: "string" } }, required: ["title", "text"] },
        maxTokens: 4000,
        temperature: 1,
      });
      const text = r.text
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/…/g, "...")
        .replace(/\s+/g, " ")
        .trim();
      const count = text.split(" ").length;
      if (count >= words * 0.7) return Response.json({ title: r.title, text: count > words * 1.25 ? fit(text, words) : text, words: text.split(" ").length, topic, source: "ai" });
    } catch (err) {
      console.error("[typing]", err);
    }
  }
  const pool = FALLBACK[level];
  const text = fit(pool[Math.floor(Math.random() * pool.length)], words);
  return Response.json({ title: "Practice passage", text, words: text.split(" ").length, topic, source: "fallback" });
}
