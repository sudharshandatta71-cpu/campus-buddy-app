import { getApiUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseVoiceNote } from "@/lib/chat-voice";

const BUCKET = "chat-voice";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function voicePathOf(body: string | null | undefined): string | null {
  const vn = parseVoiceNote(body);
  if (!vn) return null;
  try {
    const u = new URL(vn.url, "http://localhost");
    return u.searchParams.get("path");
  } catch {
    return null;
  }
}

/** Edit an existing message sent by the signed-in user. */
export async function PATCH(request: Request) {
  const userId = await getApiUserId();
  if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { id?: string; body?: string } | null;
  const id = String(body?.id ?? "");
  const nextBody = typeof body?.body === "string" ? body.body.trim().slice(0, 20_000) : "";

  if (!UUID_RE.test(id)) return Response.json({ error: "Invalid message." }, { status: 400 });
  if (!nextBody) return Response.json({ error: "Message can't be empty." }, { status: 400 });

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("chat_messages")
    .select("id, sender, kind, body")
    .eq("id", id)
    .maybeSingle();

  if (!existing) return Response.json({ error: "Message not found." }, { status: 404 });
  if (existing.sender !== userId) return Response.json({ error: "You can only edit your own messages." }, { status: 403 });
  if (parseVoiceNote(existing.body)) return Response.json({ error: "Voice notes can't be edited." }, { status: 400 });

  const { data, error } = await admin
    .from("chat_messages")
    .update({ body: nextBody })
    .eq("id", id)
    .select()
    .single();

  if (error) return Response.json({ error: "Couldn't edit message." }, { status: 500 });
  return Response.json(data);
}

/** Delete a single message (own) or clear all messages in an accepted chat. */
export async function DELETE(request: Request) {
  const userId = await getApiUserId();
  if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const id = params.get("id") ?? "";
  const connectionId = params.get("connectionId") ?? "";
  const all = params.get("all") === "1";
  const admin = createAdminClient();

  if (all && connectionId) {
    if (!UUID_RE.test(connectionId)) return Response.json({ error: "Invalid chat." }, { status: 400 });
    const { data: conn } = await admin
      .from("chat_connections")
      .select("requester, addressee, status")
      .eq("id", connectionId)
      .maybeSingle();
    if (!conn || conn.status !== "accepted" || (conn.requester !== userId && conn.addressee !== userId)) {
      return Response.json({ error: "Not allowed in this chat." }, { status: 403 });
    }
    const { data: oldMsgs } = await admin.from("chat_messages").select("body").eq("connection_id", connectionId);
    const voicePaths = (oldMsgs ?? []).map((m) => voicePathOf(m.body)).filter((p): p is string => Boolean(p));
    const { error } = await admin.from("chat_messages").delete().eq("connection_id", connectionId);
    if (error) return Response.json({ error: "Couldn't delete chat messages." }, { status: 500 });
    if (voicePaths.length) {
      await admin.storage.from(BUCKET).remove(voicePaths).catch(() => {});
    }
    return Response.json({ ok: true, cleared: true, connectionId });
  }

  if (!UUID_RE.test(id)) return Response.json({ error: "Invalid message." }, { status: 400 });
  const { data: existing } = await admin
    .from("chat_messages")
    .select("id, sender, body, connection_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) return Response.json({ error: "Message not found." }, { status: 404 });
  if (existing.sender !== userId) return Response.json({ error: "You can only delete your own messages." }, { status: 403 });

  const { error } = await admin.from("chat_messages").delete().eq("id", id);
  if (error) return Response.json({ error: "Couldn't delete message." }, { status: 500 });

  const vp = voicePathOf(existing.body);
  if (vp) {
    await admin.storage.from(BUCKET).remove([vp]).catch(() => {});
  }
  return Response.json({ ok: true, id });
}
