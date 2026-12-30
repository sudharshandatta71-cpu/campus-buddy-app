"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { splitStream, type StreamNotice, type StreamSource, type WireMessage } from "@/lib/ai/protocol";
import type { DocPayload } from "@/lib/documents/types";
import { session } from "@/lib/utils";
import { deleteConversation, loadConversation, saveConversation, titleFrom, type ToolSlug } from "@/lib/history";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: Record<string, string>;
  attachments?: DocPayload[];
  sources?: StreamSource[];
  status?: "streaming" | "done" | "error" | "stopped";
  notice?: { kind: StreamNotice; message: string };
};

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()));

/** Messages that are safe to send back to the model as history. */
function toWire(messages: ChatMessage[]): WireMessage[] {
  return messages
    .filter((m) => m.content.trim().length > 0)
    .map((m) => ({
      role: m.role,
      content: m.content,
      ...(m.meta ? { meta: m.meta } : {}),
      ...(m.attachments?.length ? { attachments: m.attachments } : {}),
    }));
}

/**
 * Reads a plain-text streaming response, calling `onText` at most once per animation frame.
 * Returns the final text and any out-of-band notice.
 */
export async function readTextStream(
  response: Response,
  onText: (text: string, sources?: StreamSource[]) => void,
): Promise<{ text: string; notice?: { kind: StreamNotice; message: string }; sources?: StreamSource[] }> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let frame = 0;

  const flush = () => {
    frame = 0;
    const parsed = splitStream(raw);
    onText(parsed.text, parsed.sources);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    raw += decoder.decode(value, { stream: true });
    if (!frame) frame = requestAnimationFrame(flush);
  }
  raw += decoder.decode();
  if (frame) cancelAnimationFrame(frame);
  return splitStream(raw);
}

export async function errorFromResponse(response: Response) {
  if (response.status === 401) {
    // A full reload drops in-memory state and lets the proxy run the sign-in redirect.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    return "Your session expired. Redirecting to sign in…";
  }
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? `Request failed (${response.status}). Please try again.`;
}

export function useConversation({ endpoint, storageKey, tool }: { endpoint: string; storageKey: string; tool: ToolSlug }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const restored = useRef(false);
  const dirty = useRef(false);
  const idRef = useRef<string | null>(null);

  // Restore this tab's open conversation (sessionStorage is per-tab and cleared on sign-out).
  /* eslint-disable react-hooks/set-state-in-effect -- one-time hydration from browser storage */
  useEffect(() => {
    const saved = session.get<{ id: string | null; messages: ChatMessage[] }>(storageKey);
    if (saved?.messages?.length) {
      setMessages(saved.messages.map((m) => (m.status === "streaming" ? { ...m, status: "stopped" } : m)));
      setConversationId(saved.id);
      idRef.current = saved.id;
    }
    restored.current = true;
    setHydrated(true);
  }, [storageKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (restored.current && !streaming && messages.length) session.set(storageKey, { id: conversationId, messages });
  }, [messages, streaming, storageKey, conversationId]);

  // Save to the user's history whenever an answer finishes.
  useEffect(() => {
    if (streaming || !dirty.current) return;
    dirty.current = false;
    const stored = messages
      .filter((m) => m.content.trim())
      .map((m) => ({
        role: m.role,
        content: m.content,
        ...(m.meta ? { meta: m.meta } : {}),
        ...(m.attachments?.length ? { attachments: m.attachments } : {}),
        ...(m.sources?.length ? { sources: m.sources } : {}),
      }));
    const firstUser = stored.find((m) => m.role === "user");
    if (!firstUser) return;
    saveConversation({ id: idRef.current, tool, title: titleFrom(firstUser.content), messages: stored }).then((id) => {
      if (id && id !== idRef.current) {
        idRef.current = id;
        setConversationId(id);
      }
    });
  }, [streaming, messages, tool]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    async (history: ChatMessage[]) => {
      const controller = new AbortController();
      abortRef.current = controller;
      dirty.current = true;
      const assistantId = uid();
      setMessages([...history, { id: assistantId, role: "assistant", content: "", status: "streaming" }]);
      setStreaming(true);

      const patch = (update: Partial<ChatMessage>) =>
        setMessages((all) => all.map((m) => (m.id === assistantId ? { ...m, ...update } : m)));

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: toWire(history) }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          patch({ status: "error", notice: { kind: "error", message: await errorFromResponse(response) } });
          return;
        }
        const { text, notice, sources } = await readTextStream(response, (t, src) =>
          patch(src ? { content: t, sources: src } : { content: t }),
        );
        patch({ content: text, status: notice?.kind === "error" ? "error" : "done", notice, ...(sources ? { sources } : {}) });
      } catch (err) {
        if (controller.signal.aborted) {
          patch({ status: "stopped" });
        } else {
          console.error(err);
          patch({ status: "error", notice: { kind: "error", message: "Network error — check your connection and try again." } });
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreaming(false);
      }
    },
    [endpoint],
  );

  const send = useCallback(
    (content: string, meta?: Record<string, string>, attachments?: DocPayload[]) => {
      const text = content.trim() || (attachments?.length ? "Please review the attached file." : "");
      if (!text || streaming) return;
      run([...messages, { id: uid(), role: "user", content: text, meta, attachments, status: "done" }]);
    },
    [messages, run, streaming],
  );

  /** Re-run the last user turn (after an error, a stop, or to get a fresh answer). */
  const regenerate = useCallback(() => {
    if (streaming) return;
    let end = messages.length;
    while (end > 0 && messages[end - 1].role === "assistant") end--;
    if (end === 0) return;
    run(messages.slice(0, end));
  }, [messages, run, streaming]);

  const persistMessages = useCallback(
    (next: ChatMessage[]) => {
      const stored = next
        .filter((m) => m.content.trim())
        .map((m) => ({
          role: m.role,
          content: m.content,
          ...(m.meta ? { meta: m.meta } : {}),
          ...(m.attachments?.length ? { attachments: m.attachments } : {}),
          ...(m.sources?.length ? { sources: m.sources } : {}),
        }));
      const firstUser = stored.find((m) => m.role === "user");
      if (!firstUser) {
        if (idRef.current) {
          const oldId = idRef.current;
          idRef.current = null;
          setConversationId(null);
          void deleteConversation(oldId);
        }
        session.remove(storageKey);
        return;
      }
      void saveConversation({ id: idRef.current, tool, title: titleFrom(firstUser.content), messages: stored }).then((id) => {
        if (id && id !== idRef.current) {
          idRef.current = id;
          setConversationId(id);
        }
      });
    },
    [storageKey, tool],
  );

  /** Delete a single message from the current conversation. */
  const deleteMessage = useCallback(
    (messageId: string) => {
      if (streaming) return;
      const next = messages.filter((m) => m.id !== messageId);
      setMessages(next);
      if (next.length === 0) {
        if (idRef.current) {
          const oldId = idRef.current;
          idRef.current = null;
          setConversationId(null);
          void deleteConversation(oldId);
        }
        session.remove(storageKey);
      } else {
        session.set(storageKey, { id: idRef.current, messages: next });
        persistMessages(next);
      }
    },
    [messages, streaming, storageKey, persistMessages],
  );

  /** Edit a message in place; editing a user prompt re-runs the answer from that turn. */
  const editMessage = useCallback(
    (messageId: string, newContent: string, rerun = true) => {
      const trimmed = newContent.trim();
      if (!trimmed || streaming) return;
      const idx = messages.findIndex((m) => m.id === messageId);
      if (idx < 0) return;
      const target = messages[idx];
      if (target.role === "user" && rerun) {
        const updatedHistory = [...messages.slice(0, idx), { ...target, content: trimmed, status: "done" as const }];
        void run(updatedHistory);
      } else {
        const next = messages.map((m) => (m.id === messageId ? { ...m, content: trimmed } : m));
        setMessages(next);
        session.set(storageKey, { id: idRef.current, messages: next });
        persistMessages(next);
      }
    },
    [messages, streaming, run, storageKey, persistMessages],
  );

  /** Delete the entire conversation from history and reset the workspace. */
  const deleteChat = useCallback(async () => {
    abortRef.current?.abort();
    const oldId = idRef.current;
    setMessages([]);
    setConversationId(null);
    idRef.current = null;
    dirty.current = false;
    session.remove(storageKey);
    if (oldId) await deleteConversation(oldId);
  }, [storageKey]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    idRef.current = null;
    session.remove(storageKey);
  }, [storageKey]);

  /** Open a saved conversation from history. */
  const open = useCallback(
    async (id: string) => {
      abortRef.current?.abort();
      const conv = await loadConversation(id);
      if (!conv) return false;
      dirty.current = false;
      idRef.current = conv.id;
      setConversationId(conv.id);
      setMessages(
        conv.messages.map((m) => ({
          id: uid(),
          role: m.role,
          content: m.content,
          meta: m.meta,
          attachments: m.attachments,
          sources: m.sources,
          status: "done",
        })),
      );
      return true;
    },
    [],
  );

  return { messages, conversationId, streaming, hydrated, send, regenerate, editMessage, deleteMessage, deleteChat, stop, reset, open };
}
