import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMailerConfigured, sendMail } from "@/lib/email/mailer";
import { authLinkEmail, type AuthLinkKind } from "@/lib/email/templates";

/**
 * Verification and password-reset emails sent through the app's own SMTP (the same Gmail sender
 * that delivers Account IDs). Supabase's built-in mailer only delivers to the project's team
 * members (and 2 emails/hour), so relying on it breaks sign-up for everyone else.
 *
 * The admin API generates a one-time token without sending anything; we email a link to our own
 * /auth/confirm route, which verifies the token and signs the user in.
 */
export type AuthLinkResult =
  | { status: "sent"; userId: string; isNew: boolean }
  | { status: "exists" | "no_user" | "rate_limited" | "failed"; userId?: string };

const COOLDOWN_MS = 45_000;
const lastSent = new Map<string, number>();

export function canSendAuthEmails() {
  return isMailerConfigured() && Boolean(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function sendAuthLink(
  kind: AuthLinkKind,
  opts: { email: string; origin: string; password?: string; fullName?: string },
): Promise<AuthLinkResult> {
  const email = opts.email.trim().toLowerCase();
  const key = `${kind}:${email}`;
  const last = lastSent.get(key) ?? 0;
  if (Date.now() - last < COOLDOWN_MS) return { status: "rate_limited" };

  const admin = createAdminClient();
  const next = kind === "recovery" ? "/reset-password" : "/dashboard?welcome=1";

  const generated =
    kind === "signup"
      ? await admin.auth.admin.generateLink({ type: "signup", email, password: opts.password!, options: { data: { full_name: opts.fullName } } })
      : await admin.auth.admin.generateLink({ type: kind === "recovery" ? "recovery" : "magiclink", email });

  if (generated.error) {
    const code = (generated.error as { code?: string }).code;
    if (code === "email_exists" || /already been registered/i.test(generated.error.message)) return { status: "exists" };
    if (code === "user_not_found" || /not found/i.test(generated.error.message)) return { status: "no_user" };
    console.error("[auth-links] generateLink failed:", generated.error.message);
    return { status: "failed" };
  }

  const user = generated.data.user;
  const isNew = Date.now() - new Date(user.created_at).getTime() < 60_000;

  // Signing up again before verifying: keep the newest password and name, like Supabase's own sign-up.
  if (kind === "signup" && !isNew && !user.email_confirmed_at) {
    await admin.auth.admin.updateUserById(user.id, { password: opts.password, user_metadata: { full_name: opts.fullName } });
  }

  const { hashed_token, verification_type } = generated.data.properties;
  const link = `${opts.origin}/auth/confirm?token_hash=${encodeURIComponent(hashed_token)}&type=${verification_type}&next=${encodeURIComponent(next)}`;

  try {
    const name = opts.fullName || (user.user_metadata?.full_name as string | undefined) || "";
    await sendMail({ to: email, ...authLinkEmail({ kind, name, email, link }) });
    lastSent.set(key, Date.now());
    return { status: "sent", userId: user.id, isNew };
  } catch (err) {
    console.error("[auth-links] send failed:", err);
    return { status: "failed", userId: user.id };
  }
}

const PROVIDER_NAMES: Record<string, string> = { google: "Google", github: "GitHub", azure: "Microsoft" };

/**
 * If this email belongs to an account that only signs in with Google/GitHub (so it has no password),
 * returns the provider names; otherwise null.
 */
export async function socialOnlyProviders(email: string): Promise<string[] | null> {
  try {
    const admin = createAdminClient();
    const { data: profile } = await admin.from("profiles").select("id").eq("email", email.trim().toLowerCase()).maybeSingle();
    if (!profile) return null;
    const { data } = await admin.auth.admin.getUserById(profile.id);
    const providers = (data.user?.app_metadata?.providers as string[] | undefined) ?? [];
    const hasPassword = providers.includes("email") || data.user?.app_metadata?.has_password === true;
    return !hasPassword && providers.length ? providers.map((p) => PROVIDER_NAMES[p] ?? p) : null;
  } catch {
    return null;
  }
}

/** Remembers that a Google/GitHub account has added a password (Supabase doesn't expose this). */
export async function markHasPassword(userId: string) {
  try {
    await createAdminClient().auth.admin.updateUserById(userId, { app_metadata: { has_password: true } });
  } catch {}
}
