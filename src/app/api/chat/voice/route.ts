import { randomUUID } from "crypto";
import { getApiUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { encodeVoiceNote } from "@/lib/chat-voice";

const BUCKET = "chat-voice";
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATH_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f-]{36})\.(webm|ogg|mp4|mp3|wav|aac|m4a)$/i;

const MIME_TO_EXT: Record<string, { ext: string; mime: string }> = {
  "audio/webm": { ext: "webm", mime: "audio/webm" },
  "audio/ogg": { ext: "ogg", mime: "audio/ogg" },
  "audio/mp4": { ext: "mp4", mime: "audio/mp4" },
  "audio/x-m4a": { ext: "m4a", mime: "audio/mp4" },
  "audio/m4a": { ext: "m4a", mime: "audio/mp4" },
  "audio/mpeg": { ext: "mp3", mime: "audio/mpeg" },
  "audio/wav": { ext: "wav", mime: "audio/wav" },
  "audio/x-wav": { ext: "wav", mime: "audio/wav" },
  "audio/aac": { ext: "aac", mime: "audio/aac" },
};

const EXT_TO_MIME: Record<string, string> = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  mp4: "audio/mp4",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  aac: "audio/aac",
};

let bucketReady = false;

async function ensureBucket(admin: ReturnType<typeof createAdminClient>) {
  if (bucketReady) return;
  const { data: buckets } = await admin.storage.listBuckets();
  if (!buckets?.some((b) => b.name === BUCKET)) {
    const { error } = await admin.storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_BYTES,
    });
    if (error && !/already exists/i.test(error.message)) {
      throw new Error(error.message);
    }
  }
  bucketReady = true;
}

async function isAcceptedMember(admin: ReturnType<typeof createAdminClient>, connectionId: string, userId: string): Promise<boolean> {
  if (!UUID_RE.test(connectionId)) return false;
  const { data } = await admin
    .from("chat_connections")
    .select("requester, addressee, status")
    .eq("id", connectionId)
    .maybeSingle();
  return Boolean(data && data.status === "accepted" && (data.requester === userId || data.addressee === userId));
}

export async function POST(request: Request) {
  const userId = await getApiUserId();
  if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const connectionId = String(form?.get("connectionId") ?? "");
  const audio = form?.get("audio");
  const rawDuration = Number(form?.get("duration") ?? 0);
  const duration = Number.isFinite(rawDuration) ? Math.min(600, Math.max(0, Math.round(rawDuration))) : 0;

  if (!UUID_RE.test(connectionId)) return Response.json({ error: "Invalid chat." }, { status: 400 });
  if (!(audio instanceof Blob) || audio.size === 0) return Response.json({ error: "Empty voice note." }, { status: 400 });
  if (audio.size > MAX_BYTES) return Response.json({ error: "Voice note is too large (max 5 MB)." }, { status: 413 });

  const baseMime = (audio.type || "audio/webm").split(";")[0].trim().toLowerCase();
  const fmt = MIME_TO_EXT[baseMime] ?? { ext: "webm", mime: "audio/webm" };

  const admin = createAdminClient();
  if (!(await isAcceptedMember(admin, connectionId, userId))) {
    return Response.json({ error: "Not allowed in this chat." }, { status: 403 });
  }

  try {
    await ensureBucket(admin);
    const path = `${connectionId}/${randomUUID()}.${fmt.ext}`;
    const bytes = new Uint8Array(await audio.arrayBuffer());
    const { error: uploadErr } = await admin.storage.from(BUCKET).upload(path, bytes, {
      contentType: fmt.mime,
      upsert: false,
    });
    if (uploadErr) {
      console.error("[chat/voice] upload", uploadErr);
      return Response.json({ error: "Couldn't save voice note." }, { status: 500 });
    }

    const body = encodeVoiceNote({
      url: `/api/chat/voice?path=${encodeURIComponent(path)}`,
      duration,
      mime: fmt.mime,
    });

    const { data: msg, error: insertErr } = await admin
      .from("chat_messages")
      .insert({ connection_id: connectionId, sender: userId, kind: "text", body, language: null })
      .select()
      .single();

    if (insertErr) {
      console.error("[chat/voice] insert", insertErr);
      await admin.storage.from(BUCKET).remove([path]);
      return Response.json({ error: "Couldn't send voice note." }, { status: 500 });
    }
    return Response.json(msg);
  } catch (err) {
    console.error("[chat/voice] error", err);
    return Response.json({ error: "Couldn't save voice note." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const userId = await getApiUserId();
  if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });

  const path = new URL(request.url).searchParams.get("path") ?? "";
  const match = path.match(PATH_RE);
  if (!match) return Response.json({ error: "Invalid voice note." }, { status: 400 });

  const [, connectionId, , ext] = match;
  const admin = createAdminClient();
  if (!(await isAcceptedMember(admin, connectionId, userId))) {
    return Response.json({ error: "Not allowed." }, { status: 403 });
  }

  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) return Response.json({ error: "Voice note not found." }, { status: 404 });

  const buf = await data.arrayBuffer();
  return new Response(buf, {
    status: 200,
    headers: {
      "Content-Type": EXT_TO_MIME[ext.toLowerCase()] ?? "audio/webm",
      "Content-Length": String(buf.byteLength),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
