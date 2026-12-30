"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Code2,
  Copy,
  Loader2,
  MessageSquareText,
  MessagesSquare,
  Mic,
  Minus,
  Paperclip,
  Pause,
  Pencil,
  Play,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { CodeEditor } from "@/components/code/code-editor";
import { ToolHeader } from "@/components/tools/tool-page";
import { createClient } from "@/lib/supabase/client";
import { LANGUAGES, LANGUAGE_BY_ID } from "@/lib/exec/languages";
import { formatDuration, parseVoiceNote, type VoiceNotePayload } from "@/lib/chat-voice";
import { cn, initials } from "@/lib/utils";

type Contact = {
  id: string;
  status: "pending" | "accepted" | "rejected";
  incoming: boolean;
  other_id: string;
  other_name: string | null;
  other_avatar: string | null;
  other_account: string;
  last_body: string | null;
  last_kind: string | null;
  last_at: string | null;
  updated_at: string;
};
type Message = { id: string; connection_id: string; sender: string; kind: "text" | "code"; body: string; language: string | null; created_at: string };
type Found = { id: string; full_name: string | null; avatar_url: string | null; account_id: string };
type Pair = { connection_id: string; code: string; language: string; stdin: string; output: string; updated_by: string | null; updated_at: string };

const ACCOUNT_RE = /^CB-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;

function Avatar({ name, url, size = 40 }: { name: string; url: string | null; size?: number }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- profile photo from the sign-in provider
    <img src={url} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-maroon-500 to-maroon-800 font-bold text-beige-50" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name) || "?"}
    </span>
  );
}

/** Turns URLs in plain text into links that open in a new tab. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="font-semibold break-all underline underline-offset-2">
            {p}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function CodeBubble({ m, mine, compact = false }: { m: Message; mine: boolean; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={cn("w-full overflow-hidden rounded-2xl border", compact ? "max-w-[260px]" : "max-w-[560px]", mine ? "border-maroon-700/40" : "border-maroon-900/12")}>
      <div className="flex items-center gap-2 bg-ink-900 px-3 py-1.5 text-[11.5px] text-beige-300/80">
        <Code2 className="size-3.5" /> {LANGUAGE_BY_ID[m.language ?? ""]?.label ?? m.language ?? "Code"}
        <button
          onClick={() => {
            void navigator.clipboard.writeText(m.body);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          }}
          className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white/10"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className={cn("scroll-thin overflow-auto bg-ink-950 p-3 font-mono leading-relaxed text-beige-100", compact ? "max-h-40 text-[11px]" : "max-h-80 text-[12.5px]")}>{m.body}</pre>
    </div>
  );
}

function VoiceBubble({ note, mine, compact = false }: { note: VoiceNotePayload; mine: boolean; compact?: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(note.duration);
  const [loadErr, setLoadErr] = useState(false);

  const toggle = async () => {
    const a = audioRef.current;
    if (!a) return;
    setLoadErr(false);
    if (playing) {
      a.pause();
    } else {
      try {
        await a.play();
      } catch {
        setLoadErr(true);
      }
    }
  };

  const progress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-[20px] px-3 py-2",
        compact ? "min-w-[205px] max-w-[250px]" : "min-w-[235px] max-w-[300px]",
        mine ? "rounded-br-md bg-gradient-to-br from-maroon-600 to-maroon-800 text-beige-50" : "rounded-bl-md border border-maroon-900/10 bg-white text-ink-900",
      )}
    >
      <audio
        ref={audioRef}
        src={note.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onError={() => setLoadErr(true)}
      />
      <button
        type="button"
        onClick={() => void toggle()}
        className={cn(
          "grid shrink-0 cursor-pointer place-items-center rounded-full transition",
          compact ? "size-8" : "size-9",
          mine ? "bg-beige-50 text-maroon-800 hover:bg-white" : "bg-maroon-700 text-beige-50 hover:bg-maroon-800",
        )}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
      >
        {playing ? <Pause className={compact ? "size-3.5" : "size-4"} /> : <Play className={cn("ml-0.5", compact ? "size-3.5" : "size-4")} />}
      </button>
      <div className="min-w-0 flex-1">
        <div
          className={cn("relative h-1.5 w-full cursor-pointer overflow-hidden rounded-full", mine ? "bg-white/25" : "bg-maroon-900/12")}
          onClick={(e) => {
            const a = audioRef.current;
            if (!a || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            a.currentTime = ratio * duration;
            setCurrent(a.currentTime);
          }}
        >
          <div className={cn("h-full rounded-full transition-[width] duration-100", mine ? "bg-gold-300" : "bg-maroon-600")} style={{ width: `${progress}%` }} />
        </div>
        <div className={cn("mt-1 flex items-center justify-between text-[11px]", mine ? "text-beige-100/80" : "text-ink-500")}>
          <span className="inline-flex items-center gap-1">
            <Mic className="size-3" /> {loadErr ? "Couldn't play" : "Voice note"}
          </span>
          <span className="tabular-nums">{formatDuration(playing || current > 0 ? current : duration)}</span>
        </div>
      </div>
    </div>
  );
}

export function ChatConnectTool({ accountId, name }: { accountId: string; name: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [me, setMe] = useState<{ id: string; account: string; name: string } | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [lookup, setLookup] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [lookupState, setLookupState] = useState<"idle" | "searching" | "none" | "self" | "sent">("idle");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [codeMode, setCodeMode] = useState(false);
  const [codeLang, setCodeLang] = useState("python");
  const [sending, setSending] = useState(false);
  const [pairOpen, setPairOpen] = useState(false);
  const [pairChatOpen, setPairChatOpen] = useState(true);
  const [pairUnread, setPairUnread] = useState(false);
  const [pair, setPair] = useState<Pair | null>(null);
  const [pairRunning, setPairRunning] = useState(false);
  const [partnerEditing, setPartnerEditing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [voiceSending, setVoiceSending] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [msgBusyId, setMsgBusyId] = useState<string | null>(null);
  const editingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [unread, setUnread] = useState<Record<string, boolean>>({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const pairBottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pairTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<string | null>(null);
  const pairOpenRef = useRef(false);
  const pairChatOpenRef = useRef(true);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartedRef = useRef(0);
  const recordCancelRef = useRef(false);

  const active = contacts.find((c) => c.id === activeId) ?? null;

  const loadContacts = useCallback(async () => {
    const { data } = await supabase.rpc("chat_contacts");
    setContacts(((data ?? []) as Contact[]).filter((c) => !(c.incoming && c.status === "rejected")));
  }, [supabase]);

  // Who am I?
  useEffect(() => {
    void (async () => {
      // The session is already in the browser (no network round-trip); the profile comes from the server.
      const { data } = await supabase.auth.getSession();
      if (data.session) setMe({ id: data.session.user.id, account: accountId, name });
    })();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void loadContacts();
  }, [supabase, loadContacts, accountId, name]);

  // Live: new requests / accepts and new messages anywhere.
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel(`chat-${me.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_connections" }, () => void loadContacts())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (payload) => {
        const m = payload.new as Message;
        if (m.connection_id === activeRef.current) {
          setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
          if (pairOpenRef.current && !pairChatOpenRef.current && m.sender !== me.id) setPairUnread(true);
        } else if (m.sender !== me.id) {
          setUnread((u) => ({ ...u, [m.connection_id]: true }));
        }
        void loadContacts();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages" }, (payload) => {
        const m = payload.new as Message;
        if (m.connection_id === activeRef.current) {
          setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
        }
        void loadContacts();
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, (payload) => {
        const oldRow = payload.old as { id?: string; connection_id?: string };
        if (oldRow?.id) {
          setMessages((list) => list.filter((x) => x.id !== oldRow.id));
        }
        void loadContacts();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_pair_sessions" }, (payload) => {
        const p = payload.new as Pair;
        if (!p || p.connection_id !== activeRef.current) return;
        if (p.updated_by !== me.id) {
          setPair(p);
          setPartnerEditing(true);
          if (editingTimer.current) clearTimeout(editingTimer.current);
          editingTimer.current = setTimeout(() => setPartnerEditing(false), 2500);
        }
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, me, loadContacts]);

  // Open a conversation.
  useEffect(() => {
    activeRef.current = activeId;
    if (!activeId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading the selected conversation
    setLoadingMsgs(true);
    setUnread((u) => ({ ...u, [activeId]: false }));
    void (async () => {
      const { data } = await supabase.from("chat_messages").select("*").eq("connection_id", activeId).order("created_at").limit(500);
      if (activeRef.current !== activeId) return;
      setMessages((data ?? []) as Message[]);
      setLoadingMsgs(false);
      const { data: p } = await supabase.from("chat_pair_sessions").select("*").eq("connection_id", activeId).maybeSingle();
      setPair((p as Pair) ?? null);
    })();
  }, [supabase, activeId]);

  useEffect(() => {
    pairOpenRef.current = pairOpen;
    pairChatOpenRef.current = pairChatOpen;
    if (pairOpen && pairChatOpen) {
      setPairUnread(false);
      pairBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [pairOpen, pairChatOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    if (pairOpen && pairChatOpen) pairBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId, pairOpen, pairChatOpen]);

  // ── Voice notes ──
  const cleanupRecorder = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    recordStreamRef.current?.getTracks().forEach((t) => t.stop());
    recordStreamRef.current = null;
    recorderRef.current = null;
    recordChunksRef.current = [];
    setRecording(false);
    setRecordSecs(0);
  }, []);

  useEffect(() => {
    return () => {
      recordCancelRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
      cleanupRecorder();
    };
  }, [cleanupRecorder, activeId]);

  const startRecording = async () => {
    if (!active || active.status !== "accepted" || recording || voiceSending) return;
    setVoiceError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("Voice recording isn't supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      recordStreamRef.current = stream;
      recorderRef.current = recorder;
      recordChunksRef.current = [];
      recordCancelRef.current = false;
      recordStartedRef.current = Date.now();
      const targetConnId = active.id;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const cancelled = recordCancelRef.current;
        const mime = recorder.mimeType || preferred || "audio/webm";
        const blob = new Blob(recordChunksRef.current, { type: mime });
        const secs = Math.max(1, Math.round((Date.now() - recordStartedRef.current) / 1000));
        cleanupRecorder();
        if (cancelled || blob.size === 0) return;
        void (async () => {
          setVoiceSending(true);
          try {
            const ext = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "mp4" : "webm";
            const form = new FormData();
            form.append("connectionId", targetConnId);
            form.append("duration", String(secs));
            form.append("audio", blob, `voice-note.${ext}`);
            const res = await fetch("/api/chat/voice", { method: "POST", body: form });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? "Couldn't send voice note.");
            if (activeRef.current === targetConnId) {
              setMessages((list) => (list.some((x) => x.id === data.id) ? list : [...list, data as Message]));
            }
            void loadContacts();
          } catch (err) {
            setVoiceError(err instanceof Error ? err.message : "Couldn't send voice note.");
          } finally {
            setVoiceSending(false);
          }
        })();
      };

      recorder.start();
      setRecording(true);
      setRecordSecs(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSecs(Math.floor((Date.now() - recordStartedRef.current) / 1000));
      }, 250);
    } catch {
      cleanupRecorder();
      setVoiceError("Allow microphone access to send a voice note.");
    }
  };

  const cancelRecording = () => {
    recordCancelRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanupRecorder();
    }
  };

  const stopAndSendRecording = () => {
    recordCancelRef.current = false;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  // ── Find & request ──
  const search = async () => {
    const id = lookup.trim().toUpperCase();
    setFound(null);
    setLookupError(null);
    if (!ACCOUNT_RE.test(id)) {
      setLookupError("Enter a full Account ID like CB-AB12-CD34-EF56-GH78.");
      return;
    }
    if (id === me?.account) {
      setLookupState("self");
      return;
    }
    setLookupState("searching");
    const { data } = await supabase.rpc("find_account", { p_account_id: id });
    const row = (data as Found[] | null)?.[0];
    setFound(row ?? null);
    setLookupState(row ? "idle" : "none");
  };

  const request = async () => {
    if (!found) return;
    const { data, error } = await supabase.rpc("chat_request", { p_account_id: found.account_id });
    if (error) {
      setLookupError(error.message);
      return;
    }
    setLookupState("sent");
    setFound(null);
    setLookup("");
    await loadContacts();
    const existing = contacts.find((c) => c.id === data);
    if (existing?.status === "accepted") setActiveId(existing.id);
  };

  const respond = async (c: Contact, accept: boolean) => {
    await supabase.rpc("chat_respond", { p_connection: c.id, p_accept: accept });
    await loadContacts();
    if (accept) setActiveId(c.id);
  };

  const removeConnection = async (c: Contact) => {
    if (!window.confirm(c.status === "accepted" ? `Remove ${c.other_name ?? "this person"} and delete your chat history with them?` : "Cancel this request?")) return;
    await supabase.rpc("chat_remove", { p_connection: c.id });
    if (activeId === c.id) setActiveId(null);
    await loadContacts();
  };

  // ── Send ──
  const send = async (body = text, kind: "text" | "code" = codeMode ? "code" : "text", language = codeMode ? codeLang : null) => {
    if (!active || active.status !== "accepted" || !body.trim() || sending) return;
    setSending(true);
    const { data, error } = await supabase.from("chat_messages").insert({ connection_id: active.id, kind, body: body.slice(0, 20000), language }).select().single();
    setSending(false);
    if (error) return;
    setMessages((list) => (list.some((x) => x.id === data.id) ? list : [...list, data as Message]));
    if (body === text) setText("");
    void loadContacts();
  };

  const saveEditMessage = async (id: string) => {
    const trimmed = editingDraft.trim();
    if (!trimmed || msgBusyId) return;
    setMsgBusyId(id);
    try {
      const res = await fetch("/api/chat/message", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, body: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVoiceError(data.error ?? "Couldn't edit message.");
        return;
      }
      setMessages((list) => list.map((x) => (x.id === id ? (data as Message) : x)));
      setEditingMsgId(null);
      setEditingDraft("");
      void loadContacts();
    } finally {
      setMsgBusyId(null);
    }
  };

  const deleteSingleMessage = async (id: string) => {
    if (msgBusyId) return;
    setMsgBusyId(id);
    try {
      const res = await fetch(`/api/chat/message?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setVoiceError(data.error ?? "Couldn't delete message.");
        return;
      }
      setMessages((list) => list.filter((x) => x.id !== id));
      if (editingMsgId === id) setEditingMsgId(null);
      void loadContacts();
    } finally {
      setMsgBusyId(null);
    }
  };

  const clearEntireChat = async () => {
    if (!active) return;
    if (!window.confirm(`Delete all messages with ${active.other_name ?? "this person"}?`)) return;
    const res = await fetch(`/api/chat/message?connectionId=${encodeURIComponent(active.id)}&all=1`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setVoiceError(data.error ?? "Couldn't clear chat.");
      return;
    }
    setMessages([]);
    setEditingMsgId(null);
    void loadContacts();
  };

  /** Shares a code or text file as a code message (read in the browser — nothing is uploaded elsewhere). */
  const shareFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 20_000) {
      window.alert("That file is too large to share in chat (max 20 KB of text).");
      return;
    }
    const body = await f.text();
    const ext = f.name.split(".").pop()?.toLowerCase();
    const l = LANGUAGES.find((x) => x.ext === ext);
    await send(`// ${f.name}
${body}`, "code", l?.id ?? "plaintext");
  };

  // ── Pair programming ──
  const updatePair = (p: Partial<Pair>) => {
    if (!active || !me) return;
    const next: Pair = {
      connection_id: active.id,
      code: pair?.code ?? LANGUAGE_BY_ID.python.template,
      language: pair?.language ?? "python",
      stdin: pair?.stdin ?? "",
      output: pair?.output ?? "",
      updated_at: new Date().toISOString(),
      ...p,
      updated_by: me.id,
    };
    setPair(next);
    if (pairTimer.current) clearTimeout(pairTimer.current);
    pairTimer.current = setTimeout(() => {
      void supabase.from("chat_pair_sessions").upsert(next);
    }, 250);
  };

  const openPair = () => {
    setPairOpen(true);
    setPairChatOpen(true);
    setPairUnread(false);
    if (!pair && active) updatePair({});
  };

  const runPair = async () => {
    if (!pair) return;
    setPairRunning(true);
    try {
      const res = await fetch("/api/exec", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: pair.language, code: pair.code, stdin: pair.stdin }) });
      const r = await res.json();
      const out = !res.ok ? `⚠ ${r.error}` : [r.compileOutput, r.stdout, r.stderr].filter(Boolean).join("\n") || "(no output)";
      updatePair({ output: `${out}\n\n— ran in ${r.ms ?? 0} ms by ${me?.name || "you"}` });
    } finally {
      setPairRunning(false);
    }
  };

  const incoming = contacts.filter((c) => c.status === "pending" && c.incoming);
  const sent = contacts.filter((c) => !c.incoming && c.status !== "accepted");
  const friends = contacts.filter((c) => c.status === "accepted");

  return (
    <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
      <ToolHeader icon={MessagesSquare} title="Chat" subtitle="Connect with other Campus Buddy students by Account ID — chat, share code and links, and pair-program live" />

      <div className="mt-6 grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Sidebar */}
        <aside className={cn("space-y-4", activeId && "max-lg:hidden")}>
          <div className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-4 shadow-soft">
            <p className="text-[11.5px] font-bold tracking-[0.14em] text-ink-500 uppercase">Your Account ID</p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="flex-1 truncate rounded-xl bg-maroon-900/6 px-3 py-2 font-mono text-[13px] font-semibold text-maroon-900">{accountId || "…"}</code>
              <button
                onClick={() => {
                  if (!me?.account) return;
                  void navigator.clipboard.writeText(me.account);
                  setCopiedId(true);
                  setTimeout(() => setCopiedId(false), 1400);
                }}
                className="grid size-9 cursor-pointer place-items-center rounded-xl border border-maroon-900/10 bg-white/80 text-maroon-700"
                aria-label="Copy your Account ID"
              >
                {copiedId ? <Check className="size-4" /> : <Copy className="size-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[12px] text-ink-500">Share it with friends so they can send you a request.</p>

            <p className="mt-4 text-[11.5px] font-bold tracking-[0.14em] text-ink-500 uppercase">Connect with someone</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void search();
              }}
              className="mt-1.5 flex gap-2"
            >
              <input
                value={lookup}
                onChange={(e) => {
                  setLookup(e.target.value.toUpperCase());
                  setLookupState("idle");
                  setLookupError(null);
                }}
                placeholder="CB-XXXX-XXXX-XXXX-XXXX"
                className="h-10 min-w-0 flex-1 rounded-xl border border-maroon-900/12 bg-white/85 px-3 font-mono text-[13px] outline-none focus:border-maroon-500/40 focus:ring-4 focus:ring-maroon-500/10"
                aria-label="Their Account ID"
              />
              <button type="submit" className="grid size-10 cursor-pointer place-items-center rounded-xl bg-maroon-700 text-beige-50" aria-label="Find">
                {lookupState === "searching" ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              </button>
            </form>
            <AnimatePresence mode="wait">
              {found && (
                <motion.div key="found" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 flex items-center gap-3 rounded-2xl border border-maroon-900/10 bg-white/85 p-3">
                  <Avatar name={found.full_name ?? "?"} url={found.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-ink-900">{found.full_name || "Campus Buddy user"}</p>
                    <p className="truncate font-mono text-[11px] text-ink-500">{found.account_id}</p>
                  </div>
                  <button onClick={request} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-br from-maroon-500 to-maroon-800 px-3 text-[12.5px] font-bold text-white">
                    <UserPlus className="size-4" /> Request
                  </button>
                </motion.div>
              )}
              {lookupState === "none" && <p className="mt-2 text-[12.5px] text-maroon-700">No account has that Account ID.</p>}
              {lookupState === "self" && <p className="mt-2 text-[12.5px] text-maroon-700">That&apos;s your own Account ID.</p>}
              {lookupState === "sent" && <p className="mt-2 text-[12.5px] font-semibold text-emerald-700">Request sent! You can chat once they accept.</p>}
              {lookupError && <p className="mt-2 text-[12.5px] text-maroon-700">{lookupError}</p>}
            </AnimatePresence>
          </div>

          {incoming.length > 0 && (
            <div className="rounded-[24px] border border-gold-400/50 bg-gold-300/15 p-4 shadow-soft">
              <p className="text-[11.5px] font-bold tracking-[0.14em] text-ink-700 uppercase">Requests ({incoming.length})</p>
              <ul className="mt-2 space-y-2">
                {incoming.map((c) => (
                  <li key={c.id} className="flex items-center gap-2.5 rounded-2xl bg-white/80 p-2.5">
                    <Avatar name={c.other_name ?? "?"} url={c.other_avatar} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold">{c.other_name || "Campus Buddy user"}</p>
                      <p className="truncate font-mono text-[10.5px] text-ink-500">{c.other_account}</p>
                    </div>
                    <button onClick={() => respond(c, true)} className="grid size-8 cursor-pointer place-items-center rounded-lg bg-emerald-600 text-white" aria-label="Accept" title="Accept">
                      <Check className="size-4" />
                    </button>
                    <button onClick={() => respond(c, false)} className="grid size-8 cursor-pointer place-items-center rounded-lg bg-maroon-100 text-maroon-700" aria-label="Reject" title="Reject">
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-[24px] border border-maroon-900/10 bg-beige-50/90 p-2 shadow-soft">
            <p className="flex items-center gap-1.5 px-2.5 pt-2 pb-1 text-[11.5px] font-bold tracking-[0.14em] text-ink-500 uppercase">
              <Users className="size-3.5" /> Chats ({friends.length})
            </p>
            {friends.length === 0 && <p className="px-3 py-4 text-[13px] text-ink-500">No connections yet — send a request using someone&apos;s Account ID.</p>}
            <ul>
              {friends.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => {
                      setActiveId(c.id);
                      setPairOpen(false);
                    }}
                    className={cn("flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-left transition", activeId === c.id ? "bg-maroon-700 text-beige-50" : "hover:bg-maroon-900/5")}
                  >
                    <Avatar name={c.other_name ?? "?"} url={c.other_avatar} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold">{c.other_name || "Campus Buddy user"}</p>
                      <p className={cn("truncate text-[12.5px]", activeId === c.id ? "text-beige-200/80" : "text-ink-500")}>
                        {c.last_body
                          ? (() => {
                              const vn = parseVoiceNote(c.last_body);
                              if (vn) return `🎤 Voice note (${formatDuration(vn.duration)})`;
                              return c.last_kind === "code" ? "💻 Shared code" : c.last_body;
                            })()
                          : "Say hello 👋"}
                      </p>
                    </div>
                    {unread[c.id] && <span className="size-2.5 shrink-0 rounded-full bg-gold-400" aria-label="New messages" />}
                  </button>
                </li>
              ))}
            </ul>
            {sent.length > 0 && (
              <>
                <p className="px-2.5 pt-3 pb-1 text-[11.5px] font-bold tracking-[0.14em] text-ink-500 uppercase">Sent requests</p>
                <ul>
                  {sent.map((c) => (
                    <li key={c.id} className="flex items-center gap-3 rounded-2xl p-2.5">
                      <Avatar name={c.other_name ?? "?"} url={c.other_avatar} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold">{c.other_name || "Campus Buddy user"}</p>
                        <p className={cn("text-[11.5px] font-semibold", c.status === "rejected" ? "text-maroon-600" : "text-ink-500")}>{c.status === "rejected" ? "Declined" : "Waiting for them to accept"}</p>
                      </div>
                      <button onClick={() => removeConnection(c)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-500 hover:bg-maroon-900/6" aria-label="Cancel request" title="Cancel">
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </aside>

        {/* Conversation */}
        <section className={cn("flex h-[calc(100dvh-170px)] min-h-[560px] flex-col overflow-hidden rounded-[28px] border border-maroon-900/10 bg-beige-50/90 shadow-soft", !activeId && "max-lg:hidden")}>
          {!active ? (
            <div className="grid flex-1 place-items-center p-8 text-center">
              <div>
                <MessageSquareText className="mx-auto size-12 text-maroon-300" />
                <p className="mt-3 font-display text-xl font-semibold text-maroon-900">Pick a chat</p>
                <p className="mt-1 max-w-sm text-[14px] text-ink-500">Connect using a friend&apos;s Account ID. Once they accept, you can message, share code and links, and pair-program together.</p>
              </div>
            </div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-maroon-900/8 px-4 py-3">
                <button onClick={() => setActiveId(null)} className="grid size-9 cursor-pointer place-items-center rounded-xl text-ink-600 hover:bg-maroon-900/6 lg:hidden" aria-label="Back">
                  <ArrowLeft className="size-4" />
                </button>
                <Avatar name={active.other_name ?? "?"} url={active.other_avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-ink-900">{active.other_name || "Campus Buddy user"}</p>
                  <p className="truncate font-mono text-[11px] text-ink-500">{active.other_account}</p>
                </div>
                <button
                  onClick={() => (pairOpen ? setPairOpen(false) : openPair())}
                  className={cn(
                    "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-bold transition",
                    pairOpen ? "bg-maroon-700 text-beige-50" : "border border-maroon-900/12 bg-white/80 text-maroon-800 hover:bg-white",
                  )}
                >
                  <Code2 className="size-4" /> {pairOpen ? "Close pair programming" : "Pair program"}
                </button>
                <button
                  onClick={() => void clearEntireChat()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-maroon-900/12 bg-white/80 px-2.5 text-[12px] font-semibold text-maroon-700 hover:bg-maroon-50"
                  aria-label="Delete entire chat"
                  title="Delete all messages in this chat"
                >
                  <Trash2 className="size-3.5" /> <span className="hidden sm:inline">Clear chat</span>
                </button>
                <button onClick={() => removeConnection(active)} className="grid size-9 cursor-pointer place-items-center rounded-xl text-ink-500 hover:bg-maroon-900/6" aria-label="Remove connection" title="Remove connection">
                  <X className="size-4" />
                </button>
              </header>

              <div className="flex min-h-0 flex-1 flex-col">
                {/* Messages */}
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="scroll-thin min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
                    {loadingMsgs ? (
                      <p className="flex items-center justify-center gap-2 py-10 text-[13px] text-ink-500">
                        <Loader2 className="size-4 animate-spin" /> Loading messages…
                      </p>
                    ) : messages.length === 0 ? (
                      <p className="py-14 text-center text-[13.5px] text-ink-500">You&apos;re connected! Say hello 👋</p>
                    ) : (
                      messages.map((m, i) => {
                        const mine = m.sender === me?.id;
                        const voice = m.kind === "text" ? parseVoiceNote(m.body) : null;
                        const showTime = i === 0 || new Date(m.created_at).getTime() - new Date(messages[i - 1].created_at).getTime() > 10 * 60_000;
                        return (
                          <div key={m.id}>
                            {showTime && (
                              <p className="my-2 text-center text-[11px] text-ink-400">{new Date(m.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                            )}
                            <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className={cn("group flex flex-col", mine ? "items-end" : "items-start")}>
                              {editingMsgId === m.id ? (
                                <div className="w-full max-w-[78%] rounded-2xl border border-maroon-500/35 bg-white p-2.5 shadow-soft">
                                  <textarea
                                    value={editingDraft}
                                    onChange={(e) => setEditingDraft(e.target.value)}
                                    rows={m.kind === "code" ? 5 : 2}
                                    autoFocus
                                    className={cn("w-full resize-y rounded-xl border border-maroon-900/12 bg-beige-50 p-2 text-ink-900 outline-none focus:border-maroon-500/50", m.kind === "code" ? "font-mono text-[12px]" : "text-[13.5px]")}
                                  />
                                  <div className="mt-1.5 flex justify-end gap-1.5">
                                    <button type="button" onClick={() => setEditingMsgId(null)} className="cursor-pointer rounded-lg border border-maroon-900/12 px-2.5 py-1 text-[11.5px] font-semibold text-ink-600">Cancel</button>
                                    <button type="button" disabled={!editingDraft.trim() || msgBusyId === m.id} onClick={() => void saveEditMessage(m.id)} className="cursor-pointer rounded-lg bg-maroon-700 px-2.5 py-1 text-[11.5px] font-bold text-white disabled:opacity-40">Save</button>
                                  </div>
                                </div>
                              ) : m.kind === "code" ? (
                                <CodeBubble m={m} mine={mine} />
                              ) : voice ? (
                                <VoiceBubble note={voice} mine={mine} />
                              ) : (
                                <p
                                  className={cn(
                                    "max-w-[75%] rounded-[20px] px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap",
                                    mine ? "rounded-br-md bg-gradient-to-br from-maroon-600 to-maroon-800 text-beige-50" : "rounded-bl-md border border-maroon-900/8 bg-white text-ink-900",
                                  )}
                                >
                                  <Linkified text={m.body} />
                                </p>
                              )}
                              {mine && editingMsgId !== m.id && (
                                <div className="mt-1 flex items-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                                  {!voice && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingMsgId(m.id);
                                        setEditingDraft(m.body);
                                      }}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-ink-500 hover:bg-maroon-900/6 hover:text-maroon-800"
                                      aria-label="Edit message"
                                    >
                                      <Pencil className="size-3" /> Edit
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={msgBusyId === m.id}
                                    onClick={() => void deleteSingleMessage(m.id)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-ink-500 hover:bg-maroon-50 hover:text-maroon-700 disabled:opacity-40"
                                    aria-label="Delete message"
                                  >
                                    <Trash2 className="size-3" /> Delete
                                  </button>
                                </div>
                              )}
                            </motion.div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* Composer */}
                  <div className="border-t border-maroon-900/8 p-3">
                    {voiceError && (
                      <p className="mb-2 flex items-center gap-1.5 text-[12px] text-maroon-700">
                        <CircleAlert className="size-3.5 shrink-0" /> {voiceError}
                      </p>
                    )}
                    {codeMode && !recording && (
                      <div className="mb-2 flex items-center gap-2">
                        <select value={codeLang} onChange={(e) => setCodeLang(e.target.value)} className="h-8 cursor-pointer rounded-lg border border-maroon-900/12 bg-white/85 px-2 text-[12.5px] font-semibold" aria-label="Code language">
                          {LANGUAGES.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                        <span className="text-[12px] text-ink-500">Sharing a code snippet</span>
                      </div>
                    )}
                    {recording ? (
                      <div className="flex items-center gap-2 rounded-2xl border border-maroon-500/30 bg-maroon-50 px-3 py-2">
                        <span className="size-2.5 animate-pulse rounded-full bg-maroon-600" />
                        <span className="text-[13.5px] font-semibold text-maroon-900">Recording voice note</span>
                        <span className="ml-1 font-mono text-[13px] font-bold text-maroon-700 tabular-nums">{formatDuration(recordSecs)}</span>
                        <button
                          type="button"
                          onClick={cancelRecording}
                          className="ml-auto inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-maroon-900/15 bg-white px-3 text-[12.5px] font-semibold text-ink-700 hover:bg-maroon-900/5"
                        >
                          <Trash2 className="size-3.5" /> Cancel
                        </button>
                        <button
                          type="button"
                          onClick={stopAndSendRecording}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-br from-maroon-500 to-maroon-800 px-3.5 text-[12.5px] font-bold text-white"
                        >
                          <Send className="size-3.5" /> Send
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-end gap-2">
                        <button
                          onClick={() => setCodeMode((v) => !v)}
                          className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl transition", codeMode ? "bg-ink-900 text-gold-300" : "border border-maroon-900/12 bg-white/85 text-ink-600 hover:text-maroon-800")}
                          title={codeMode ? "Switch to text" : "Share code"}
                          aria-label={codeMode ? "Switch to text" : "Share code"}
                        >
                          <Code2 className="size-5" />
                        </button>
                        <button
                          onClick={() => fileRef.current?.click()}
                          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl border border-maroon-900/12 bg-white/85 text-ink-600 transition hover:text-maroon-800"
                          title="Share a code or text file"
                          aria-label="Share a code or text file"
                        >
                          <Paperclip className="size-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void startRecording()}
                          disabled={voiceSending}
                          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl border border-maroon-900/12 bg-white/85 text-ink-600 transition hover:text-maroon-800 disabled:opacity-40"
                          title="Record a voice note"
                          aria-label="Record a voice note"
                        >
                          {voiceSending ? <Loader2 className="size-5 animate-spin" /> : <Mic className="size-5" />}
                        </button>
                        <input
                          ref={fileRef}
                          type="file"
                          hidden
                          accept=".py,.cpp,.cc,.c,.h,.java,.js,.ts,.jsx,.tsx,.cs,.go,.rs,.rb,.php,.kt,.swift,.sql,.html,.css,.json,.md,.txt,.sh"
                          onChange={(e) => {
                            void shareFile(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                        <textarea
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey && !codeMode) {
                              e.preventDefault();
                              void send();
                            }
                          }}
                          rows={codeMode ? 6 : 1}
                          placeholder={codeMode ? "Paste your code…" : "Message, link or idea… (Enter to send)"}
                          className={cn(
                            "max-h-48 min-h-11 flex-1 resize-none rounded-2xl border border-maroon-900/12 px-4 py-2.5 text-[14.5px] outline-none focus:border-maroon-500/40 focus:ring-4 focus:ring-maroon-500/10",
                            codeMode ? "bg-ink-950 font-mono text-[13px] text-beige-100" : "bg-white/90",
                          )}
                        />
                        <button
                          onClick={() => send()}
                          disabled={!text.trim() || sending}
                          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-white shadow-glow transition hover:brightness-110 disabled:opacity-40"
                          aria-label="Send"
                        >
                          {sending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Fullscreen Pair Programming + floating corner chat block */}
      <AnimatePresence>
        {pairOpen && active && (
          <motion.div
            key="pair-fullscreen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col bg-ink-950 text-beige-100"
          >
            {/* Fullscreen top bar */}
            <header className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-ink-900/95 px-3 py-2 sm:px-4">
              <button
                type="button"
                onClick={() => setPairOpen(false)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-[12.5px] font-semibold text-beige-100 hover:bg-white/12"
              >
                <ArrowLeft className="size-3.5" /> Exit
              </button>
              <div className="flex items-center gap-2 pl-1">
                <Avatar name={active.other_name ?? "?"} url={active.other_avatar} size={28} />
                <span className="max-w-[140px] truncate text-[13px] font-bold">{active.other_name || "Partner"}</span>
              </div>
              <select
                value={pair?.language ?? "python"}
                onChange={(e) => {
                  const l = LANGUAGE_BY_ID[e.target.value];
                  updatePair({ language: l.id, code: pair?.code?.trim() ? pair.code : l.template });
                }}
                className="h-8 cursor-pointer rounded-lg border border-white/12 bg-white/[0.06] px-2 text-[12.5px] font-semibold text-beige-100 outline-none"
                aria-label="Language"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id} className="bg-ink-900">
                    {l.label}
                  </option>
                ))}
              </select>
              <span className={cn("hidden text-[12px] transition md:inline", partnerEditing ? "text-gold-300" : "text-beige-300/55")}>
                {partnerEditing ? `${active.other_name?.split(" ")[0] || "Your partner"} is editing…` : "Live — both of you see every change"}
              </span>
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => pair && void send(pair.code, "code", pair.language)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[12px] text-beige-200/85 hover:bg-white/10"
                  title="Post this code in the chat"
                >
                  <Send className="size-3.5" /> <span className="hidden sm:inline">Share to chat</span>
                </button>
                <button
                  type="button"
                  onClick={runPair}
                  disabled={pairRunning}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-[12.5px] font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  {pairRunning ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Run
                </button>
                <button
                  type="button"
                  onClick={() => setPairChatOpen((v) => !v)}
                  className={cn(
                    "relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold transition",
                    pairChatOpen ? "bg-maroon-700 text-beige-50" : "border border-white/12 bg-white/[0.06] text-beige-100 hover:bg-white/12",
                  )}
                >
                  <MessagesSquare className="size-3.5" /> Chat
                  {pairUnread && !pairChatOpen && <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-gold-400" />}
                </button>
              </div>
            </header>

            {/* Fullscreen editor + compact stdin/output bar */}
            <div className="flex min-h-0 flex-1 flex-col">
              <CodeEditor
                value={pair?.code ?? ""}
                onChange={(v) => updatePair({ code: v })}
                language={LANGUAGE_BY_ID[pair?.language ?? "python"]?.monaco ?? "python"}
                path={`pair/${active.id}`}
                className="min-h-0 flex-1"
              />
              <div className="grid h-40 shrink-0 grid-cols-1 border-t border-white/10 sm:grid-cols-2">
                <textarea
                  value={pair?.stdin ?? ""}
                  onChange={(e) => updatePair({ stdin: e.target.value })}
                  placeholder="Input (stdin)"
                  spellCheck={false}
                  className="resize-none border-b border-white/10 bg-ink-950 p-3 font-mono text-[12.5px] text-beige-100 outline-none placeholder:text-beige-300/35 sm:border-r sm:border-b-0"
                />
                <pre className="scroll-thin overflow-auto bg-ink-950 p-3 font-mono text-[12.5px] whitespace-pre-wrap text-beige-100">{pair?.output || <span className="text-beige-300/40">Output appears here for both of you.</span>}</pre>
              </div>
            </div>

            {/* Small floating chat block in the bottom-right corner */}
            {pairChatOpen ? (
              <div className="fixed right-4 bottom-4 z-[60] flex h-[420px] max-h-[calc(100dvh-4.5rem)] w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[22px] border border-maroon-900/20 bg-beige-50 text-ink-900 shadow-2xl">
                <div className="flex items-center gap-2 border-b border-maroon-900/10 bg-gradient-to-r from-maroon-800 to-maroon-700 px-3 py-2 text-beige-50">
                  <Avatar name={active.other_name ?? "?"} url={active.other_avatar} size={26} />
                  <p className="min-w-0 flex-1 truncate text-[13px] font-bold">{active.other_name || "Chat"}</p>
                  <button
                    type="button"
                    onClick={() => void clearEntireChat()}
                    className="grid size-7 cursor-pointer place-items-center rounded-lg text-beige-100/80 hover:bg-white/15 hover:text-white"
                    aria-label="Clear chat"
                    title="Delete all messages"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPairChatOpen(false)}
                    className="grid size-7 cursor-pointer place-items-center rounded-lg text-beige-100/80 hover:bg-white/15 hover:text-white"
                    aria-label="Minimize chat"
                    title="Minimize chat"
                  >
                    <Minus className="size-4" />
                  </button>
                </div>

                <div className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2.5">
                  {loadingMsgs ? (
                    <p className="flex items-center justify-center gap-1.5 py-8 text-[12px] text-ink-500">
                      <Loader2 className="size-3.5 animate-spin" /> Loading…
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="py-10 text-center text-[12px] text-ink-500">Chat or send a voice note while coding.</p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender === me?.id;
                      const voice = m.kind === "text" ? parseVoiceNote(m.body) : null;
                      return (
                        <div key={m.id} className={cn("group flex flex-col", mine ? "items-end" : "items-start")}>
                          {editingMsgId === m.id ? (
                            <div className="w-full max-w-[90%] rounded-xl border border-maroon-500/35 bg-white p-2">
                              <textarea
                                value={editingDraft}
                                onChange={(e) => setEditingDraft(e.target.value)}
                                rows={2}
                                autoFocus
                                className="w-full resize-none rounded-lg border border-maroon-900/12 bg-beige-50 p-1.5 text-[12px] outline-none"
                              />
                              <div className="mt-1 flex justify-end gap-1">
                                <button type="button" onClick={() => setEditingMsgId(null)} className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-semibold text-ink-600">Cancel</button>
                                <button type="button" disabled={!editingDraft.trim() || msgBusyId === m.id} onClick={() => void saveEditMessage(m.id)} className="cursor-pointer rounded bg-maroon-700 px-2 py-0.5 text-[11px] font-bold text-white disabled:opacity-40">Save</button>
                              </div>
                            </div>
                          ) : m.kind === "code" ? (
                            <CodeBubble m={m} mine={mine} compact />
                          ) : voice ? (
                            <VoiceBubble note={voice} mine={mine} compact />
                          ) : (
                            <p
                              className={cn(
                                "max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] leading-snug whitespace-pre-wrap",
                                mine ? "rounded-br-sm bg-gradient-to-br from-maroon-600 to-maroon-800 text-beige-50" : "rounded-bl-sm border border-maroon-900/10 bg-white text-ink-900",
                              )}
                            >
                              <Linkified text={m.body} />
                            </p>
                          )}
                          {mine && editingMsgId !== m.id && (
                            <div className="mt-0.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                              {!voice && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsgId(m.id);
                                    setEditingDraft(m.body);
                                  }}
                                  className="cursor-pointer rounded px-1 py-0.5 text-[10px] font-semibold text-ink-500 hover:text-maroon-800"
                                >
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={msgBusyId === m.id}
                                onClick={() => void deleteSingleMessage(m.id)}
                                className="cursor-pointer rounded px-1 py-0.5 text-[10px] font-semibold text-ink-500 hover:text-maroon-700 disabled:opacity-40"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={pairBottomRef} />
                </div>

                <div className="border-t border-maroon-900/10 bg-beige-50 p-2">
                  {voiceError && <p className="mb-1 px-1 text-[11px] text-maroon-700">{voiceError}</p>}
                  {recording ? (
                    <div className="flex items-center gap-2 rounded-xl border border-maroon-500/30 bg-maroon-50 px-2.5 py-1.5">
                      <span className="size-2 animate-pulse rounded-full bg-maroon-600" />
                      <span className="font-mono text-[12px] font-bold text-maroon-800 tabular-nums">{formatDuration(recordSecs)}</span>
                      <button
                        type="button"
                        onClick={cancelRecording}
                        className="ml-auto grid size-7 cursor-pointer place-items-center rounded-lg border border-maroon-900/15 bg-white text-ink-700"
                        aria-label="Cancel voice note"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={stopAndSendRecording}
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-maroon-700 px-2.5 text-[11.5px] font-bold text-white"
                      >
                        <Send className="size-3" /> Send
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void startRecording()}
                        disabled={voiceSending}
                        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-maroon-900/12 bg-white text-ink-600 hover:text-maroon-800 disabled:opacity-40"
                        title="Record a voice note"
                        aria-label="Record a voice note"
                      >
                        {voiceSending ? <Loader2 className="size-4 animate-spin" /> : <Mic className="size-4" />}
                      </button>
                      <input
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void send(text, "text", null);
                          }
                        }}
                        placeholder="Message…"
                        className="h-9 min-w-0 flex-1 rounded-xl border border-maroon-900/12 bg-white px-3 text-[13px] outline-none focus:border-maroon-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => void send(text, "text", null)}
                        disabled={!text.trim() || sending}
                        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-white disabled:opacity-40"
                        aria-label="Send message"
                      >
                        {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPairChatOpen(true)}
                className="fixed right-4 bottom-4 z-[60] inline-flex cursor-pointer items-center gap-2 rounded-full bg-gradient-to-br from-maroon-600 to-maroon-800 px-4 py-2.5 text-[13px] font-bold text-beige-50 shadow-2xl transition hover:brightness-110"
              >
                <MessagesSquare className="size-4" /> Chat
                {pairUnread && <span className="size-2.5 rounded-full bg-gold-400" />}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {contacts.length === 0 && me && (
        <p className="mt-4 flex items-center gap-2 text-[12.5px] text-ink-500">
          <CircleAlert className="size-3.5" /> Tip: your friend must have a Campus Buddy account — their Account ID was emailed to them when they signed up and is shown on their profile.
        </p>
      )}
    </div>
  );
}
