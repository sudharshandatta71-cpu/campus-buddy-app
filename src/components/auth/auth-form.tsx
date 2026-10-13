"use client";

import { submitWithoutReset } from "@/components/auth/submit";
import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  AtSign,
  BadgeCheck,
  CircleAlert,
  KeyRound,
  LockKeyhole,
  Mail,
  MailCheck,
  ShieldCheck,
  UserRound,
  Wrench,
} from "lucide-react";
import { resendVerification, signIn, signUp, type ActionState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Logo } from "@/components/brand/logo";
import { SocialButtons } from "@/components/auth/social-buttons";
import { PasswordStrength } from "@/components/auth/password-strength";
import { useToast } from "@/components/ui/toast";
import type { OAuthProvider } from "@/lib/env";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup";
const IDLE: ActionState = { status: "idle" };
const looksLikeAccountId = (v: string) => /^\s*cb[\s-]?[0-9a-z]{4}/i.test(v) && !v.includes("@");

export function FormAlert({ state }: { state: ActionState }) {
  return (
    <AnimatePresence initial={false}>
      {state.message && (state.status === "error" || state.status === "success") && (
        <motion.div
          key={state.message}
          initial={{ opacity: 0, height: 0, y: -6 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div
            role={state.status === "error" ? "alert" : "status"}
            className={cn(
              "flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[13px] leading-snug font-medium",
              state.status === "error"
                ? "border-maroon-500/25 bg-maroon-50 text-maroon-800"
                : "border-emerald-600/25 bg-emerald-50 text-emerald-900",
            )}
          >
            {state.status === "error" ? (
              <CircleAlert className="mt-px size-4 shrink-0" />
            ) : (
              <BadgeCheck className="mt-px size-4 shrink-0" />
            )}
            {state.message}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SignInForm({ next, disabled }: { next: string; disabled: boolean }) {
  const [state, action, pending] = useActionState(signIn, IDLE);
  const [identifier, setIdentifier] = useState("");
  const isAccountId = looksLikeAccountId(identifier);

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field
        name="identifier"
        label="Email or Account ID"
        autoComplete="username"
        icon={isAccountId ? <KeyRound /> : <AtSign />}
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        required
        trailing={
          <AnimatePresence>
            {isAccountId && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="rounded-full bg-maroon-700 px-2 py-0.5 text-[10px] font-bold tracking-wider text-beige-50 uppercase"
              >
                Account ID
              </motion.span>
            )}
          </AnimatePresence>
        }
      />
      <div>
        <Field name="password" type="password" label="Password" autoComplete="current-password" icon={<LockKeyhole />} required />
        <div className="flex justify-end px-1 pt-2">
          <Link
            href="/forgot-password"
            className="text-[12.5px] font-semibold text-maroon-700 underline-offset-4 transition hover:text-maroon-500 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>
      <FormAlert state={state} />
      <Button type="submit" size="lg" className="w-full" loading={pending} disabled={disabled}>
        {pending ? "Signing you in…" : "Sign in"}
        {!pending && <ArrowRight className="size-[18px] transition-transform duration-300 group-hover/btn:translate-x-1" />}
      </Button>
    </form>
  );
}

function SignUpForm({ disabled, onConfirm }: { disabled: boolean; onConfirm: (email: string) => void }) {
  const [state, action, pending] = useActionState(signUp, IDLE);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const fe = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.status === "confirm" && state.email) onConfirm(state.email);
  }, [state, onConfirm]);

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-3.5" noValidate>
      <Field name="fullName" label="Full name" autoComplete="name" icon={<UserRound />} error={fe.fullName} required />
      <Field name="email" type="email" label="Email address" autoComplete="email" icon={<Mail />} error={fe.email} required />
      <div>
        <Field
          name="password"
          type="password"
          label="Create password"
          autoComplete="new-password"
          icon={<LockKeyhole />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fe.password}
          required
        />
        <AnimatePresence>{password && <PasswordStrength password={password} />}</AnimatePresence>
      </div>
      <Field
        name="confirmPassword"
        type="password"
        label="Confirm password"
        autoComplete="new-password"
        icon={<ShieldCheck />}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={fe.confirmPassword ?? (confirm && confirm !== password ? "Passwords don't match." : undefined)}
        required
      />
      <label className="flex cursor-pointer items-start gap-3 px-1 pt-1 text-[13px] leading-snug text-ink-600 select-none">
        <span className="relative mt-0.5">
          <input
            type="checkbox"
            name="terms"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
            className="peer sr-only"
          />
          <span
            className={cn(
              "grid size-5 place-items-center rounded-md border transition-all duration-200 peer-focus-visible:ring-4 peer-focus-visible:ring-maroon-500/20",
              terms ? "border-maroon-700 bg-maroon-700" : "border-maroon-900/25 bg-white",
            )}
          >
            <motion.svg viewBox="0 0 12 12" className="size-3 text-white" initial={false}>
              <motion.path
                d="M2.5 6.2 5 8.5l4.5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{ pathLength: terms ? 1 : 0 }}
                transition={{ duration: 0.25 }}
              />
            </motion.svg>
          </span>
        </span>
        <span>
          I agree to the{" "}
          <Link href="/legal#terms" target="_blank" className="font-semibold text-maroon-700 hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/legal#privacy" target="_blank" className="font-semibold text-maroon-700 hover:underline">
            Privacy Policy
          </Link>
          .
          {fe.terms && <span className="mt-1 block font-medium text-maroon-600">{fe.terms}</span>}
        </span>
      </label>
      <FormAlert state={state.fieldErrors ? { status: "idle" } : state} />
      <Button type="submit" size="lg" className="w-full" loading={pending} disabled={disabled}>
        {pending ? "Creating your account…" : "Create account"}
        {!pending && <ArrowRight className="size-[18px] transition-transform duration-300 group-hover/btn:translate-x-1" />}
      </Button>
      <p className="px-1 text-center text-[12px] leading-relaxed text-ink-500">
        Your unique, secure <span className="font-semibold text-maroon-700">Campus Buddy Account ID</span> is emailed to you
        the moment your account is created.
      </p>
    </form>
  );
}

function ConfirmPanel({ email, onBack }: { email: string; onBack: () => void }) {
  const [resending, startResend] = useTransition();
  const [resent, setResent] = useState<ActionState | null>(null);
  const resend = () =>
    startResend(async () => {
      setResent(await resendVerification(email));
    });

  return (
    <div className="py-2 text-center">
      <motion.div
        initial={{ scale: 0.4, rotate: -20, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        className="relative mx-auto grid size-20 place-items-center"
      >
        <span className="absolute inset-0 animate-pulse-ring rounded-full bg-maroon-500/30" />
        <span className="relative grid size-20 place-items-center rounded-full bg-gradient-to-br from-maroon-500 to-maroon-800 text-white shadow-glow">
          <MailCheck className="size-9" />
        </span>
      </motion.div>
      <h3 className="mt-6 font-display text-2xl font-semibold text-maroon-900">Check your inbox</h3>
      <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-ink-600">
        Your account is created. We sent two emails to <span className="font-semibold text-ink-900">{email}</span>:
      </p>
      <ul className="mx-auto mt-5 max-w-sm space-y-2.5 text-left">
        {[
          { icon: KeyRound, title: "Your Campus Buddy Account ID", text: "Keep it safe — you can sign in with it." },
          { icon: BadgeCheck, title: "A verification link", text: "Click it to activate your account." },
        ].map((item, i) => (
          <motion.li
            key={item.title}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 + i * 0.12 }}
            className="flex items-start gap-3 rounded-2xl border border-maroon-900/10 bg-white/70 p-3.5"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-maroon-50 text-maroon-700">
              <item.icon className="size-[18px]" />
            </span>
            <span>
              <span className="block text-[13.5px] font-semibold text-ink-900">{item.title}</span>
              <span className="block text-[12.5px] text-ink-500">{item.text}</span>
            </span>
          </motion.li>
        ))}
      </ul>
      <p className="mt-5 text-[12px] text-ink-500">Can&apos;t find them? Check your spam or promotions folder.</p>
      {resent?.message && (
        <p className={cn("mt-3 text-[12.5px] font-semibold", resent.status === "success" ? "text-emerald-700" : "text-maroon-700")} role="status">
          {resent.message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button variant="outline" onClick={resend} loading={resending}>
          Resend verification link
        </Button>
        <Button variant="secondary" onClick={onBack}>
          Back to sign in
        </Button>
      </div>
    </div>
  );
}

const ERRORS: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Please request a new one.",
};

export function AuthForm({
  providers,
  next,
  error,
  signedOut,
  configured,
  initialMode = "signin",
}: {
  providers: OAuthProvider[];
  next: string;
  error?: string;
  signedOut?: boolean;
  configured: boolean;
  initialMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    if (signedOut) {
      try {
        window.sessionStorage.clear();
      } catch {
        /* storage unavailable */
      }
      toast({ kind: "success", title: "Signed out securely", description: "See you soon!" });
    }
    if (error) toast({ kind: "error", title: "Sign-in failed", description: ERRORS[error] ?? error });
  }, [signedOut, error, toast]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      <div className="absolute -inset-px rounded-[30px] bg-gradient-to-b from-white via-maroon-200/40 to-gold-300/40" aria-hidden />
      <div className="relative rounded-[29px] bg-beige-50/90 p-6 shadow-lift backdrop-blur-2xl sm:p-9">
        <div className="mb-7 flex justify-center lg:hidden">
          <Logo />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {confirmEmail ? (
            <motion.div key="confirm" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              <ConfirmPanel
                email={confirmEmail}
                onBack={() => {
                  setConfirmEmail(null);
                  setMode("signin");
                }}
              />
            </motion.div>
          ) : (
            <motion.div key="forms" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              <div className="text-center">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={mode}
                    initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                    transition={{ duration: 0.25 }}
                  >
                    <h2 className="font-display text-[1.9rem] leading-tight font-semibold tracking-tight text-maroon-900">
                      {mode === "signin" ? "Welcome back" : "Create your account"}
                    </h2>
                    <p className="mt-1.5 text-[14px] text-ink-500">
                      {mode === "signin"
                        ? "Sign in to continue your learning journey."
                        : "Join Campus Buddy — it takes less than a minute."}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Tabs */}
              <div className="relative mt-7 grid grid-cols-2 rounded-2xl border border-maroon-900/10 bg-maroon-900/[0.04] p-1" role="tablist">
                {(["signin", "signup"] as const).map((m) => (
                  <button
                    key={m}
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => setMode(m)}
                    className={cn(
                      "relative z-10 h-10 cursor-pointer rounded-xl text-[13.5px] font-semibold transition-colors duration-300",
                      mode === m ? "text-beige-50" : "text-ink-600 hover:text-maroon-800",
                    )}
                  >
                    {mode === m && (
                      <motion.span
                        layoutId="auth-tab"
                        className="absolute inset-0 -z-10 rounded-xl bg-gradient-to-br from-maroon-600 to-maroon-800 shadow-[0_6px_16px_-6px_rgb(122_21_38/0.7)]"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    {m === "signin" ? "Sign in" : "Create account"}
                  </button>
                ))}
              </div>

              {!configured && (
                <div className="mt-5 flex gap-3 rounded-2xl border border-gold-500/40 bg-gold-300/20 p-4 text-[13px] leading-snug text-ink-800">
                  <Wrench className="mt-0.5 size-4 shrink-0 text-gold-500" />
                  <span>
                    <strong className="font-semibold">Setup required.</strong> Add your Supabase keys to{" "}
                    <code className="rounded bg-white/70 px-1 font-mono text-[12px]">.env.local</code> to enable sign-in. See the
                    README for the 5-minute setup.
                  </span>
                </div>
              )}

              <div className="mt-6">
                <SocialButtons providers={providers} next={next} disabled={!configured} />
              </div>

              {providers.length > 0 && (
                <div className="my-6 flex items-center gap-4 text-[11px] font-semibold tracking-[0.18em] text-ink-400 uppercase">
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent to-maroon-900/15" />
                  or with email
                  <span className="h-px flex-1 bg-gradient-to-l from-transparent to-maroon-900/15" />
                </div>
              )}

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, x: mode === "signin" ? -20 : 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: mode === "signin" ? 20 : -20 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  {mode === "signin" ? (
                    <SignInForm next={next} disabled={!configured} />
                  ) : (
                    <SignUpForm disabled={!configured} onConfirm={setConfirmEmail} />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-6 text-center text-[12px] text-ink-500">
        Protected by Supabase Auth · <Link href="/legal#privacy" className="hover:text-maroon-700 hover:underline">Privacy</Link> ·{" "}
        <Link href="/legal#terms" className="hover:text-maroon-700 hover:underline">Terms</Link>
      </p>
    </motion.div>
  );
}
