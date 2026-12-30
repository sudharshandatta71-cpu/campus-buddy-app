import { getApiUserId } from "@/lib/auth";
import { createTTLCache } from "@/lib/cache";
import { generateGeminiJson, isGeminiConfigured } from "@/lib/ai/gemini";

const dictCache = createTTLCache<DictEntry>(500);

export type DictSense = { definition: string; example?: string; synonyms: string[]; antonyms: string[] };
export type DictMeaning = { partOfSpeech: string; senses: DictSense[]; synonyms: string[]; antonyms: string[] };
export type DictEntry = {
  word: string;
  phonetic?: string;
  audio?: string;
  meanings: DictMeaning[];
  synonyms: string[];
  antonyms: string[];
  related: string[];
  rhymes: string[];
  origin?: string;
  source: "dictionary" | "ai";
  sourceUrl?: string;
};

const UA = { "User-Agent": "CampusBuddy/1.0 (student dictionary)" };
const get = async <T,>(url: string): Promise<T | null> => {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000), next: { revalidate: 86_400 } });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
};
const uniq = (a: string[], n = 24) => [...new Set(a.map((s) => s.trim()).filter(Boolean))].slice(0, n);

type ApiEntry = {
  word: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  origin?: string;
  sourceUrls?: string[];
  meanings: { partOfSpeech: string; synonyms?: string[]; antonyms?: string[]; definitions: { definition: string; example?: string; synonyms?: string[]; antonyms?: string[] }[] }[];
};
type Muse = { word: string; score?: number }[];

const AI_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean" },
    word: { type: "string" },
    phonetic: { type: "string" },
    meanings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          partOfSpeech: { type: "string" },
          senses: { type: "array", items: { type: "object", properties: { definition: { type: "string" }, example: { type: "string" } }, required: ["definition", "example"] } },
        },
        required: ["partOfSpeech", "senses"],
      },
    },
    synonyms: { type: "array", items: { type: "string" } },
    antonyms: { type: "array", items: { type: "string" } },
  },
  required: ["found", "word", "phonetic", "meanings", "synonyms", "antonyms"],
};

/** Looks a word up in the open Free Dictionary API, enriched with Datamuse; AI fallback for technical terms. */
export async function GET(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const word = (new URL(request.url).searchParams.get("word") ?? "").trim().toLowerCase().slice(0, 60);
  if (!word || !/^[\p{L}\p{N}' .-]+$/u.test(word)) return Response.json({ error: "Type a word to look up." }, { status: 400 });

  const cached = dictCache.get(word);
  if (cached) return Response.json(cached);

  const enc = encodeURIComponent(word);
  const [dict, syn, ant, rel, rhy] = await Promise.all([
    get<ApiEntry[]>(`https://api.dictionaryapi.dev/api/v2/entries/en/${enc}`),
    get<Muse>(`https://api.datamuse.com/words?rel_syn=${enc}&max=20`),
    get<Muse>(`https://api.datamuse.com/words?rel_ant=${enc}&max=12`),
    get<Muse>(`https://api.datamuse.com/words?ml=${enc}&max=16`),
    get<Muse>(`https://api.datamuse.com/words?rel_rhy=${enc}&max=12`),
  ]);
  const museSyn = (syn ?? []).map((w) => w.word);
  const museAnt = (ant ?? []).map((w) => w.word);
  const related = uniq((rel ?? []).map((w) => w.word).filter((w) => w !== word), 14);
  const rhymes = uniq((rhy ?? []).map((w) => w.word), 12);

  if (Array.isArray(dict) && dict.length) {
    const byPos = new Map<string, DictMeaning>();
    for (const e of dict) {
      for (const m of e.meanings) {
        const cur = byPos.get(m.partOfSpeech) ?? { partOfSpeech: m.partOfSpeech, senses: [], synonyms: [], antonyms: [] };
        cur.senses.push(...m.definitions.map((d) => ({ definition: d.definition, example: d.example, synonyms: d.synonyms ?? [], antonyms: d.antonyms ?? [] })));
        cur.synonyms.push(...(m.synonyms ?? []));
        cur.antonyms.push(...(m.antonyms ?? []));
        byPos.set(m.partOfSpeech, cur);
      }
    }
    const meanings = [...byPos.values()].map((m) => ({ ...m, senses: m.senses.slice(0, 8), synonyms: uniq(m.synonyms, 12), antonyms: uniq(m.antonyms, 10) }));
    const phonetics = dict.flatMap((e) => e.phonetics ?? []);
    const entry: DictEntry = {
      word: dict[0].word,
      phonetic: dict.find((e) => e.phonetic)?.phonetic ?? phonetics.find((p) => p.text)?.text,
      audio: phonetics.find((p) => p.audio?.includes("-us"))?.audio || phonetics.find((p) => p.audio)?.audio || undefined,
      meanings,
      synonyms: uniq([...meanings.flatMap((m) => m.synonyms), ...museSyn]),
      antonyms: uniq([...meanings.flatMap((m) => m.antonyms), ...museAnt], 16),
      related,
      rhymes,
      origin: dict.find((e) => e.origin)?.origin,
      source: "dictionary",
      sourceUrl: dict[0].sourceUrls?.[0],
    };
    dictCache.set(word, entry, 24 * 3600_000);
    return Response.json(entry);
  }

  // Not in the open dictionary (often technical/academic terms): ask the AI for a dictionary-style entry.
  if (isGeminiConfigured()) {
    try {
      const ai = await generateGeminiJson<{ found: boolean; word: string; phonetic: string; meanings: { partOfSpeech: string; senses: { definition: string; example: string }[] }[]; synonyms: string[]; antonyms: string[] }>({
        system:
          "You are a precise English dictionary for students (including technical, scientific and engineering terms). If the input is a real word, term or well-known abbreviation, return a dictionary entry: IPA phonetic, meanings grouped by part of speech with clear definitions and a natural example sentence each. If it is not a real word or term, set found=false and leave the rest empty.",
        prompt: `Word or term: ${word}`,
        schema: AI_SCHEMA,
        maxTokens: 1500,
      });
      if (ai.found && ai.meanings?.length) {
        const entry: DictEntry = {
          word: ai.word || word,
          phonetic: ai.phonetic || undefined,
          meanings: ai.meanings.map((m) => ({ partOfSpeech: m.partOfSpeech, senses: m.senses.map((s) => ({ ...s, synonyms: [], antonyms: [] })), synonyms: [], antonyms: [] })),
          synonyms: uniq([...(ai.synonyms ?? []), ...museSyn]),
          antonyms: uniq([...(ai.antonyms ?? []), ...museAnt], 16),
          related,
          rhymes,
          source: "ai",
        };
        dictCache.set(word, entry, 24 * 3600_000);
        return Response.json(entry);
      }
    } catch (err) {
      console.error("[dictionary] ai", err);
    }
  }

  const sug = await get<Muse>(`https://api.datamuse.com/sug?s=${enc}&max=8`);
  return Response.json({ error: `No definition found for “${word}”.`, suggestions: (sug ?? []).map((s) => s.word).filter((w) => w !== word) }, { status: 404 });
}
