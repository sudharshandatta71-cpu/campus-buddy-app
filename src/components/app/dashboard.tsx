"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, CalendarDays, Keyboard, KeyRound, Lightbulb, Mic, Sparkles } from "lucide-react";
import { FEATURES, FEATURE_GROUPS } from "@/components/app/features";

const ORBIT = FEATURES.filter((f) => ["chat", "research", "learn", "code-generator", "resume", "interview", "career", "buddy"].includes(f.slug));
import { LogoMark } from "@/components/brand/logo";
import { Aurora, GridPattern } from "@/components/fx/aurora";
import { SpotlightCard } from "@/components/fx/spotlight-card";
import { useToast } from "@/components/ui/toast";
import { greeting } from "@/lib/utils";
import { CopyAccountId } from "@/components/app/copy-account-id";
import { useIsClient } from "@/lib/hooks";

const TIPS = [
  "Active recall beats re-reading: close the book and explain the topic out loud, then check what you missed.",
  "Space your revision — review new material after 1 day, 3 days, 7 days and 21 days.",
  "Turn every chapter into 10 questions with the Doc-to-Questions tool, then test yourself a day later.",
  "Interleave subjects in one session; switching topics strengthens long-term memory.",
  "Study in 25-minute focused blocks with 5-minute breaks — and keep your phone in another room.",
  "Teach a friend: if you can't explain it simply, you don't understand it well enough yet.",
  "Before coding, write the algorithm in plain steps. Then ask the Code Generator to implement it.",
];

function Orbit() {
  return (
    <div className="relative mx-auto aspect-square w-[260px] xl:w-[300px]" aria-hidden>
      <div className="absolute inset-0 rounded-full border border-white/10" />
      <div className="absolute inset-[18%] rounded-full border border-dashed border-gold-300/25" />
      <div className="absolute inset-[34%] rounded-full bg-maroon-400/30 blur-2xl" />
      <motion.div
        className="absolute inset-[36%] grid place-items-center"
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <LogoMark className="size-full drop-shadow-[0_18px_36px_rgba(0,0,0,0.45)]" />
      </motion.div>
      <div className="absolute inset-0 animate-spin-slow">
        {ORBIT.map((f, i) => {
          const angle = (i / ORBIT.length) * Math.PI * 2;
          const x = 50 + Math.cos(angle) * 50;
          const y = 50 + Math.sin(angle) * 50;
          const Icon = f.icon;
          return (
            <span
              key={f.slug}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${x.toFixed(2)}%`, top: `${y.toFixed(2)}%` }}
            >
              <span className="grid size-11 animate-[spin_14s_linear_infinite_reverse] place-items-center rounded-2xl border border-white/15 bg-white/10 text-gold-300 shadow-xl backdrop-blur-md">
                <Icon className="size-5" />
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function Dashboard({
  firstName,
  accountId,
  welcome,
  passwordUpdated,
}: {
  firstName: string;
  accountId: string | null;
  welcome: boolean;
  passwordUpdated: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [question, setQuestion] = useState("");
  // Greeting, date and tip depend on the visitor's clock, so they render after hydration.
  const isClient = useIsClient();
  const now = isClient ? new Date() : null;
  const tip = TIPS[now ? Math.floor(now.getTime() / 86_400_000) % TIPS.length : 0];

  useEffect(() => {
    if (welcome) {
      toast({
        kind: "success",
        title: "Welcome to Campus Buddy!",
        description: accountId ? `Your unique Account ID is ${accountId} — we've emailed it to you too.` : "Your Account ID has been emailed to you.",
      });
    }
    if (passwordUpdated) toast({ kind: "success", title: "Password updated", description: "Use your new password next time." });
    if (welcome || passwordUpdated) router.replace("/dashboard");
  }, [welcome, passwordUpdated, toast, router, accountId]);

  function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    router.push(q ? `/chat?q=${encodeURIComponent(q)}` : "/chat");
  }

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      {/* Hero */}
      <section className="grain relative overflow-hidden rounded-[32px] bg-[radial-gradient(130%_120%_at_0%_0%,#8c1a2e_0%,#4a0b16_48%,#22040a_100%)] p-6 text-beige-50 shadow-lift sm:p-10 lg:p-12">
        <Aurora />
        <GridPattern light />
        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[1fr_auto]">
          <div>
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[12px] font-semibold text-beige-200 backdrop-blur-md"
            >
              <CalendarDays className="size-3.5 text-gold-300" />
              {now ? now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) : "Today"}
            </motion.span>
            <h1 className="mt-5 font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl xl:text-6xl">
              {`${now ? greeting(now) : "Welcome back"},`.split(" ").map((w, i) => (
                <motion.span
                  key={w + i}
                  initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ delay: 0.08 + i * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="mr-[0.22em] inline-block"
                >
                  {w}
                </motion.span>
              ))}
              <br />
              <motion.span
                initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: 0.35, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="text-gradient-cream inline-block italic"
              >
                {firstName}.
              </motion.span>
            </h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55 }}
              className="mt-4 max-w-xl text-[15px] leading-relaxed text-beige-200/80"
            >
              What would you like to master today? Ask a question, generate code, plan a website or turn your notes into a test.
            </motion.p>

            <motion.form
              onSubmit={ask}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.65, duration: 0.6 }}
              className="group mt-7 flex max-w-xl items-center gap-2 rounded-[22px] border border-white/15 bg-white/10 p-1.5 pl-5 shadow-2xl backdrop-blur-xl transition focus-within:border-gold-300/50 focus-within:bg-white/15"
            >
              <Sparkles className="size-5 shrink-0 text-gold-300" />
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask anything about your studies…"
                className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-beige-200/50"
                aria-label="Ask the AI chatbot"
              />
              <button
                type="submit"
                className="inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 px-5 text-[14px] font-bold text-maroon-900 shadow-lg transition hover:brightness-105 active:scale-[0.97]"
              >
                <span className="hidden sm:inline">Ask</span> <ArrowRight className="size-4" />
              </button>
            </motion.form>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.8, rotate: -10 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ delay: 0.3, duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:block"
          >
            <Orbit />
          </motion.div>
        </div>
      </section>

      {/* Tools */}
      <div className="mt-12 mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold tracking-[0.2em] text-maroon-500 uppercase">Your AI toolkit</p>
          <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-maroon-900">Twenty-three tools. One brilliant buddy.</h2>
        </div>
      </div>

      {FEATURE_GROUPS.map((group) => (
        <section key={group} className="mb-8">
          <h3 className="mb-3 flex items-center gap-3 text-[12px] font-bold tracking-[0.2em] text-ink-500 uppercase">
            {group}
            <span className="h-px flex-1 bg-gradient-to-r from-maroon-900/15 to-transparent" />
          </h3>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {FEATURES.filter((f) => f.group === group).map((f, i) => {
          const Icon = f.icon;
          return (
            <motion.div
              key={f.slug}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: (i % 3) * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <SpotlightCard glow={f.accent} className="h-full rounded-[28px]">
                <Link
                  href={f.href}
                  className="relative flex h-full flex-col overflow-hidden rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-6 shadow-soft transition-shadow duration-500 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-maroon-500/25 focus-visible:outline-none"
                >
                  <span className="absolute top-5 right-6 font-display text-5xl font-semibold text-maroon-900/[0.06] transition-colors duration-500 group-hover/card:text-maroon-900/10">
                    {String(FEATURES.indexOf(f) + 1).padStart(2, "0")}
                  </span>
                  <span className="relative grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 via-maroon-700 to-maroon-900 text-beige-50 shadow-[0_12px_28px_-10px_rgb(122_21_38/0.8)] transition-transform duration-500 group-hover/card:-rotate-6 group-hover/card:scale-110">
                    <Icon className="size-6" />
                    <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-beige-50 bg-gold-400" />
                  </span>
                  <h3 className="relative mt-6 font-display text-[1.4rem] font-semibold text-maroon-900">{f.title}</h3>
                  <p className="relative mt-2 flex-1 text-[14px] leading-relaxed text-ink-600">{f.description}</p>
                  <span className="relative mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-maroon-700">
                    Open tool
                    <ArrowUpRight className="size-4 transition-transform duration-300 group-hover/card:translate-x-1 group-hover/card:-translate-y-1" />
                  </span>
                </Link>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>
        </section>
      ))}

      {/* Info row */}
      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="ring-animated relative rounded-[28px] p-6 lg:col-span-1"
        >
          <div className="flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-gold-500 uppercase">
            <Lightbulb className="size-4" /> Study tip of the day
          </div>
          <p className="mt-3 font-display text-[1.15rem] leading-snug text-maroon-900">“{tip}”</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.08 }}
          className="rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-6 shadow-soft"
        >
          <div className="flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
            <KeyRound className="size-4" /> Your Account ID
          </div>
          <div className="mt-3 flex items-center gap-2">
            <p className="min-w-0 font-mono text-lg font-bold tracking-wider break-all text-maroon-900">{accountId ?? "Generating…"}</p>
            {accountId && <CopyAccountId accountId={accountId} className="size-8 bg-maroon-900/6 text-maroon-700 hover:bg-maroon-900/12" />}
          </div>
          <p className="mt-1 text-[12px] text-ink-500">Unique to you — sign in with it, or share it so friends can connect with you in Chat.</p>
          <Link href="/profile" className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-maroon-700 hover:underline">
            View profile & security <ArrowRight className="size-3.5" />
          </Link>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.16 }}
          className="rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-6 shadow-soft"
        >
          <div className="flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
            <Keyboard className="size-4" /> Pro shortcuts
          </div>
          <ul className="mt-3 space-y-2 text-[13.5px] text-ink-700">
            <li className="flex items-center justify-between gap-3">
              Send message <kbd className="rounded-lg border border-maroon-900/15 bg-white px-2 py-0.5 font-mono text-[11px]">Enter</kbd>
            </li>
            <li className="flex items-center justify-between gap-3">
              New line
              <kbd className="rounded-lg border border-maroon-900/15 bg-white px-2 py-0.5 font-mono text-[11px]">Shift + Enter</kbd>
            </li>
            <li className="flex items-center justify-between gap-3">
              Ask by voice
              <span className="inline-flex items-center gap-1 rounded-lg border border-maroon-900/15 bg-white px-2 py-0.5 text-[11px] font-semibold">
                <Mic className="size-3" /> Mic
              </span>
            </li>
          </ul>
        </motion.div>
      </div>
    </div>
  );
}
