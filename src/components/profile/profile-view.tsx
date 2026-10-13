"use client";

import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BadgeCheck,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  MailWarning,
  MonitorSmartphone,
  PencilLine,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { emailMyAccountId, sendPasswordResetToSelf, signOut, updateDisplayName, type ActionState } from "@/app/auth/actions";
import { Avatar } from "@/components/app/avatar";
import { Aurora, GridPattern } from "@/components/fx/aurora";
import { PROVIDER_META } from "@/components/brand/provider-icons";
import { FormAlert } from "@/components/auth/auth-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useIsClient } from "@/lib/hooks";
import type { OAuthProvider } from "@/lib/env";
import { cn } from "@/lib/utils";

export type ProfileData = {
  name: string;
  email: string;
  avatarUrl: string | null;
  accountId: string | null;
  providers: string[];
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
};

function ProviderBadge({ provider }: { provider: string }) {
  const meta = PROVIDER_META[provider as OAuthProvider];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
      {meta ? <meta.Icon className="size-3.5" /> : <Mail className="size-3.5" />}
      {meta?.label ?? "Email"}
    </span>
  );
}

function Card({ title, icon: Icon, children, className }: { title: string; icon: typeof KeyRound; children: React.ReactNode; className?: string }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={cn("rounded-[28px] border border-maroon-900/10 bg-beige-50/85 p-6 shadow-soft", className)}
    >
      <h2 className="flex items-center gap-2 text-[12px] font-bold tracking-[0.18em] text-maroon-500 uppercase">
        <Icon className="size-4" /> {title}
      </h2>
      <div className="mt-4">{children}</div>
    </motion.section>
  );
}

function AccountIdCard({ accountId, email }: { accountId: string | null; email: string }) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const masked = accountId
    ? accountId
        .split("-")
        .map((part, i) => (i === 0 || i === 4 ? part : "••••"))
        .join("-")
    : "";

  async function copy() {
    if (!accountId) return;
    try {
      await navigator.clipboard.writeText(accountId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast({ kind: "error", title: "Couldn't copy", description: "Your browser blocked clipboard access." });
    }
  }

  function emailIt() {
    startTransition(async () => {
      const result = await emailMyAccountId();
      toast({
        kind: result.status === "success" ? "success" : "error",
        title: result.status === "success" ? "Email sent" : "Couldn't send email",
        description: result.message,
      });
    });
  }

  return (
    <Card title="Your Account ID" icon={KeyRound} className="relative overflow-hidden lg:col-span-2">
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-gold-300/25 blur-3xl" />
      {accountId ? (
        <>
          <div className="relative flex flex-wrap items-center gap-3">
            <div className="ring-animated min-w-0 flex-1 rounded-2xl px-5 py-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={revealed ? "shown" : "hidden"}
                  initial={{ opacity: 0, filter: "blur(6px)", y: 4 }}
                  animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                  exit={{ opacity: 0, filter: "blur(6px)", y: -4 }}
                  transition={{ duration: 0.25 }}
                  className="font-mono text-[clamp(1.05rem,3.4vw,1.6rem)] font-bold tracking-[0.12em] break-all text-maroon-900"
                  aria-live="polite"
                >
                  {revealed ? accountId : masked}
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="icon" onClick={() => setRevealed((r) => !r)} aria-label={revealed ? "Hide Account ID" : "Reveal Account ID"}>
                {revealed ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </Button>
              <Button variant="secondary" size="icon" onClick={copy} aria-label="Copy Account ID">
                {copied ? <Check className="size-[18px] text-emerald-600" /> : <Copy className="size-[18px]" />}
              </Button>
            </div>
          </div>
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-lg text-[13px] leading-relaxed text-ink-600">
              Your permanent, cryptographically random identifier. You can sign in with it instead of your email. Campus Buddy
              will never ask you for it by email, phone or chat.
            </p>
            <Button variant="outline" size="sm" loading={pending} onClick={emailIt}>
              {!pending && <Send className="size-3.5" />} Email it to {email.length > 26 ? "me" : email}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-[14px] text-ink-600">
          Your Account ID is being generated. Refresh in a moment — if it doesn&apos;t appear, make sure the database migration
          has been applied.
        </p>
      )}
    </Card>
  );
}

function DisplayNameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateDisplayName, { status: "idle" } as ActionState);
  return (
    <Card title="Display name" icon={PencilLine}>
      <form action={action} className="space-y-3">
        <Field name="fullName" label="Full name" defaultValue={name} icon={<UserRound />} autoComplete="name" />
        <FormAlert state={state} />
        <Button type="submit" size="sm" loading={pending}>
          Save changes
        </Button>
      </form>
    </Card>
  );
}

function SecurityCard({ hasPassword, providers }: { hasPassword: boolean; providers: string[] }) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const social = providers.filter((p) => p !== "email").map((p) => PROVIDER_META[p as OAuthProvider]?.label ?? p);

  function resetPassword() {
    startTransition(async () => {
      const result = await sendPasswordResetToSelf();
      toast({
        kind: result.status === "success" ? "success" : "error",
        title: result.status === "success" ? "Check your inbox" : "Couldn't send link",
        description: result.message,
      });
    });
  }

  return (
    <Card title="Security" icon={ShieldCheck}>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-maroon-900/8 bg-white/70 p-4">
          <div>
            <p className="text-[14px] font-semibold text-ink-900">Password</p>
            <p className="text-[12.5px] text-ink-500">
              {hasPassword ? "Get a secure link to set a new password." : `You sign in with ${social.join(" & ") || "a provider"}.`}
            </p>
          </div>
          <Button variant="secondary" size="sm" loading={pending} onClick={resetPassword}>
            {hasPassword ? "Change" : "Set password"}
          </Button>
        </div>
        <form action={signOut} className="flex items-center justify-between gap-3 rounded-2xl border border-maroon-900/8 bg-white/70 p-4">
          <input type="hidden" name="scope" value="global" />
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-ink-900">
              <MonitorSmartphone className="size-4 text-maroon-600" /> All devices
            </p>
            <p className="text-[12.5px] text-ink-500">Sign out everywhere you&apos;re signed in.</p>
          </div>
          <Button type="submit" variant="danger" size="sm">
            Sign out all
          </Button>
        </form>
      </div>
    </Card>
  );
}

export function ProfileView({ data }: { data: ProfileData }) {
  const isClient = useIsClient();
  const fmt = (iso: string | null, withTime = false) =>
    iso && isClient
      ? new Date(iso).toLocaleString(undefined, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "long" })
      : "—";

  const providers = data.providers.length ? data.providers : ["email"];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      {/* Cover */}
      <section className="grain relative overflow-hidden rounded-[32px] bg-[radial-gradient(120%_140%_at_100%_0%,#a3243a_0%,#5e0f1c_45%,#26040a_100%)] px-6 pt-10 pb-8 shadow-lift sm:px-10">
        <Aurora />
        <GridPattern light />
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 16 }}
              className="relative"
            >
              <span className="absolute -inset-1.5 animate-spin-slow rounded-full bg-[conic-gradient(from_0deg,#f0d49a,#b02a3e,#f0d49a,#7a1526,#f0d49a)] opacity-80 blur-[2px]" />
              <Avatar name={data.name} src={data.avatarUrl} className="relative size-24 text-3xl ring-4 ring-maroon-900" />
            </motion.div>
            <div className="text-beige-50">
              <motion.h1
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="font-display text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                {data.name}
              </motion.h1>
              <p className="mt-1 text-[14px] text-beige-200/80">{data.email}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {providers.map((p) => (
                  <ProviderBadge key={p} provider={p} />
                ))}
                {data.emailConfirmed ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[12px] font-semibold text-emerald-100">
                    <BadgeCheck className="size-3.5" /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/25 px-2.5 py-1 text-[12px] font-semibold text-gold-300">
                    <MailWarning className="size-3.5" /> Email not verified
                  </span>
                )}
              </div>
            </div>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 text-[14px] font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <AccountIdCard accountId={data.accountId} email={data.email} />

        <Card title="Account details" icon={UserRound}>
          <dl className="divide-y divide-maroon-900/8">
            {[
              { icon: Mail, label: "Email", value: data.email },
              { icon: KeyRound, label: "Sign-in methods", value: providers.map((p) => PROVIDER_META[p as OAuthProvider]?.label ?? "Email & password").join(", ") },
              { icon: CalendarDays, label: "Member since", value: fmt(data.createdAt) },
              { icon: Clock, label: "Last sign-in", value: fmt(data.lastSignInAt, true) },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 py-3 text-[14px]">
                <dt className="flex items-center gap-2 text-ink-500">
                  <row.icon className="size-4 text-maroon-500" /> {row.label}
                </dt>
                <dd className="truncate text-right font-semibold text-ink-900">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <div className="grid gap-5">
          <DisplayNameForm name={data.name} />
        </div>

        <div className="lg:col-span-2">
          <SecurityCard hasPassword={providers.includes("email")} providers={providers} />
        </div>
      </div>
    </div>
  );
}
