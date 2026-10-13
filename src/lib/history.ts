"use client";

import { createClient } from "@/lib/supabase/client";
import type { DocPayload } from "@/lib/documents/types";
import type { StreamSource } from "@/lib/ai/protocol";

export type ToolSlug =
  | "chat"
  | "code-generator"
  | "code-explainer"
  | "web-studio"
  | "summarizer"
  | "quiz"
  | "research"
  | "learn"
  | "schedule"
  | "resume"
  | "interview"
  | "career"
  | "jobs"
  | "buddy";

export const TOOL_LABELS: Record<ToolSlug, string> = {
  chat: "AI Chatbot",
  "code-generator": "Code Generator",
  "code-explainer": "Code Explainer",
  "web-studio": "Web Dev Studio",
  summarizer: "Summarizer",
  quiz: "Doc-to-Questions",
  research: "Research Mode",
  learn: "Learn Hub",
  schedule: "Schedule",
  resume: "Resume Builder",
  interview: "Interview Prep",
  career: "Career Mentor",
  jobs: "Jobs & Internships",
  buddy: "Motivational Buddy",
};

export type StoredMessage = {
  role: "user" | "assistant";
  content: string;
  meta?: Record<string, string>;
  attachments?: DocPayload[];
  sources?: StreamSource[];
};

export type HistoryItem = { id: string; tool: ToolSlug; title: string; updated_at: string; snippet: string };

export type Conversation = {
  id: string;
  tool: ToolSlug;
  title: string;
  messages: StoredMessage[];
  meta: Record<string, unknown>;
  updated_at: string;
};

let client: ReturnType<typeof createClient> | null = null;
const db = () => (client ??= createClient());

/** Tells every open history list to refresh. */
export const HISTORY_EVENT = "cb:history-changed";
const announce = () => window.dispatchEvent(new Event(HISTORY_EVENT));

export function titleFrom(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 70 ? `${line.slice(0, 67)}…` : line || "New chat";
}

export async function searchHistory(query: string, tool?: ToolSlug | null, limit = 60): Promise<HistoryItem[]> {
  const { data, error } = await db().rpc("search_conversations", {
    q: query,
    p_tool: tool ?? null,
    max_rows: limit,
  });
  if (error) throw error;
  return (data ?? []) as HistoryItem[];
}

export async function loadConversation(id: string): Promise<Conversation | null> {
  const { data } = await db()
    .from("conversations")
    .select("id, tool, title, messages, meta, updated_at")
    .eq("id", id)
    .maybeSingle<Conversation>();
  return data;
}

/** Inserts (no id) or updates a conversation and returns its id. */
export async function saveConversation(input: {
  id?: string | null;
  tool: ToolSlug;
  title: string;
  messages: StoredMessage[];
  meta?: Record<string, unknown>;
}): Promise<string | null> {
  const row = {
    tool: input.tool,
    title: input.title,
    messages: input.messages,
    meta: input.meta ?? {},
    content: input.messages
      .map((m) => [m.attachments?.map((a) => `[${a.name}]`).join(" "), m.content].filter(Boolean).join(" "))
      .join("\n\n")
      .slice(0, 400_000),
  };
  const query = input.id
    ? db().from("conversations").update(row).eq("id", input.id).select("id").single<{ id: string }>()
    : db().from("conversations").insert(row).select("id").single<{ id: string }>();
  const { data, error } = await query;
  if (error) {
    console.error("[history] save failed:", error.message);
    return input.id ?? null;
  }
  announce();
  return data.id;
}

export async function deleteConversation(id: string) {
  await db().from("conversations").delete().eq("id", id);
  announce();
}

export async function renameConversation(id: string, title: string) {
  await db().from("conversations").update({ title: titleFrom(title) }).eq("id", id);
  announce();
}
