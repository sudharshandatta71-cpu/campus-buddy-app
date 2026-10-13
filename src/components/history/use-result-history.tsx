"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HistoryDrawer } from "@/components/history/history-panel";
import { loadConversation, saveConversation, type Conversation, type StoredMessage, type ToolSlug } from "@/lib/history";

/** History for one-shot tools (summaries, question sets): every finished result becomes an entry. */
export function useResultHistory({
  tool,
  openId,
  onOpen,
  onNew,
}: {
  tool: ToolSlug;
  openId?: string;
  onOpen: (conversation: Conversation) => void;
  onNew: () => void;
}) {
  const router = useRouter();
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const handlers = useRef({ onOpen, onNew });
  useEffect(() => {
    handlers.current = { onOpen, onNew };
  });

  const openEntry = useCallback(async (id: string) => {
    const conv = await loadConversation(id);
    if (!conv) return;
    setCurrentId(conv.id);
    handlers.current.onOpen(conv);
  }, []);

  const openedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!openId || openedRef.current === openId) return;
    openedRef.current = openId;
    openEntry(openId).then(() => router.replace(`/${tool}`));
  }, [openId, openEntry, router, tool]);

  const currentRef = useRef<string | null>(null);
  useEffect(() => {
    currentRef.current = currentId;
  }, [currentId]);

  /** Saves a new entry, or updates the open one when `update` is true. */
  const save = useCallback(
    async (title: string, messages: StoredMessage[], meta: Record<string, unknown>, update = false) => {
      const id = await saveConversation({ id: update ? currentRef.current : null, tool, title, messages, meta });
      if (id) {
        currentRef.current = id;
        setCurrentId(id);
      }
      return id;
    },
    [tool],
  );

  const drawer = (
    <HistoryDrawer
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      tool={tool}
      currentId={currentId}
      onNew={() => {
        setCurrentId(null);
        handlers.current.onNew();
      }}
      onSelect={(it) => {
        if (it.tool === tool) openEntry(it.id);
        else router.push(`/${it.tool}?c=${it.id}`);
      }}
    />
  );

  return { drawer, openDrawer: () => setDrawerOpen(true), save, setCurrentId };
}
