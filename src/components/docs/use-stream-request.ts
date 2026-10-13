"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorFromResponse, readTextStream } from "@/components/chat/use-conversation";
import type { StreamNotice } from "@/lib/ai/protocol";

type Status = "idle" | "streaming" | "done" | "error" | "stopped";

/** One-shot streamed request (summaries, question sets). */
export function useStreamRequest(endpoint: string) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [notice, setNotice] = useState<{ kind: StreamNotice; message: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const start = useCallback(
    async (body: unknown) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setText("");
      setNotice(null);
      setStatus("streaming");
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          setNotice({ kind: "error", message: await errorFromResponse(response) });
          setStatus("error");
          return;
        }
        const result = await readTextStream(response, setText);
        setText(result.text);
        setNotice(result.notice ?? null);
        setStatus(result.notice?.kind === "error" ? "error" : "done");
      } catch (err) {
        if (controller.signal.aborted) {
          if (abortRef.current === controller) setStatus("stopped");
        } else {
          console.error(err);
          setNotice({ kind: "error", message: "Network error — check your connection and try again." });
          setStatus("error");
        }
      }
    },
    [endpoint],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setText("");
    setNotice(null);
    setStatus("idle");
  }, []);

  /** Show a previously saved result. */
  const load = useCallback((saved: string) => {
    abortRef.current?.abort();
    abortRef.current = null;
    setText(saved);
    setNotice(null);
    setStatus("done");
  }, []);

  return { text, status, notice, start, stop, reset, load };
}
