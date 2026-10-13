"use client";

import { useMemo } from "react";
import { parse, Allow } from "partial-json";
import { useStreamRequest } from "@/components/docs/use-stream-request";

/** Streams a JSON response and exposes it parsed (partially, while it arrives). */
export function useJsonStream<T>(endpoint: string) {
  const req = useStreamRequest(endpoint);
  const data = useMemo<Partial<T> | null>(() => {
    if (!req.text.trim()) return null;
    try {
      return parse(req.text, Allow.ALL) as Partial<T>;
    } catch {
      return null;
    }
  }, [req.text]);
  return { ...req, data };
}
