"use client";

import { submitWithoutReset } from "@/components/auth/submit";
import { useActionState, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, AtSign, KeyRound, LockKeyhole, MailCheck, ShieldCheck } from "lucide-react";
import { requestPasswordReset, updatePassword, type ActionState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Logo } from "@/components/brand/logo";
import { FormAlert } from "@/components/auth/auth-form";
import { PasswordStrength } from "@/components/auth/password-strength";

const IDLE: ActionState = { status: "idle" };

function Card({ icon: Icon, title, subtitle, children }: { icon: typeof KeyRound; title: string; subtitle: string; children: React.ReactNode }) {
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
        <motion.div
          initial={{ scale: 0.5, rotate: -15, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
          className="mx-auto grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-maroon-500 to-maroon-800 text-white shadow-glow"
        >
          <Icon className="size-7" />
        </motion.div>
        <h2 className="mt-5 text-center font-display text-[1.75rem] leading-tight font-semibold text-maroon-900">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-center text-[14px] text-ink-500">{subtitle}</p>
        <div className="mt-7">{children}</div>
      </div>
    </motion.div>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, IDLE);

  return (
    <Card icon={KeyRound} title="Forgot your password?" subtitle="Enter your email or Account ID and we'll send you a secure reset link.">
      <AnimatePresence mode="wait" initial={false}>
        {state.status === "success" ? (
          <motion.div key="sent" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
            <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
              <MailCheck className="size-6" />
            </div>
            <p className="text-[14px] leading-relaxed text-ink-700">{state.message}</p>
            <p className="mt-2 text-[12.5px] text-ink-500">Don&apos;t forget to check your spam folder.</p>
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submitWithoutReset(action)} className="space-y-4" exit={{ opacity: 0, y: -10 }} noValidate>
            <Field name="identifier" label="Email or Account ID" icon={<AtSign />} autoComplete="username" required />
            <FormAlert state={state} />
            <Button type="submit" size="lg" className="w-full" loading={pending}>
              {pending ? "Sending link…" : "Send reset link"}
              {!pending && <ArrowRight className="size-[18px]" />}
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
      <Link
        href="/login"
        className="mt-6 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-maroon-700 transition hover:gap-2.5"
      >
        <ArrowLeft className="size-4" /> Back to sign in
      </Link>
    </Card>
  );
}

export function ResetPasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(updatePassword, IDLE);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  return (
    <Card icon={ShieldCheck} title="Set a new password" subtitle={`Choose a strong password for ${email}.`}>
      <form onSubmit={submitWithoutReset(action)} className="space-y-3.5" noValidate>
        <div>
          <Field
            name="password"
            type="password"
            label="New password"
            autoComplete="new-password"
            icon={<LockKeyhole />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <AnimatePresence>{password && <PasswordStrength password={password} />}</AnimatePresence>
        </div>
        <Field
          name="confirmPassword"
          type="password"
          label="Confirm new password"
          autoComplete="new-password"
          icon={<ShieldCheck />}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={confirm && confirm !== password ? "Passwords don't match." : undefined}
          required
        />
        <FormAlert state={state} />
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          {pending ? "Updating…" : "Update password"}
        </Button>
      </form>
    </Card>
  );
}
