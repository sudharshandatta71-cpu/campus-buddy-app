export type VoiceNotePayload = {
  url: string;
  duration: number;
  mime: string;
};

export const VOICE_NOTE_PREFIX = "[[CB_VOICE]]";

export function encodeVoiceNote(payload: VoiceNotePayload): string {
  return `${VOICE_NOTE_PREFIX}${JSON.stringify({
    url: payload.url,
    duration: Math.max(0, Math.round(payload.duration)),
    mime: payload.mime,
  })}`;
}

export function parseVoiceNote(body: string | null | undefined): VoiceNotePayload | null {
  if (!body || !body.startsWith(VOICE_NOTE_PREFIX)) return null;
  try {
    const parsed = JSON.parse(body.slice(VOICE_NOTE_PREFIX.length)) as Partial<VoiceNotePayload>;
    if (typeof parsed?.url !== "string" || !parsed.url.startsWith("/api/chat/voice?path=")) return null;
    return {
      url: parsed.url,
      duration: typeof parsed.duration === "number" && Number.isFinite(parsed.duration) ? Math.max(0, Math.round(parsed.duration)) : 0,
      mime: typeof parsed.mime === "string" && parsed.mime ? parsed.mime : "audio/webm",
    };
  } catch {
    return null;
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
