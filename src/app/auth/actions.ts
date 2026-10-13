"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { deliverAccountIdEmail, emailForAccountId, normaliseAccountId } from "@/lib/account";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { passwordIssues } from "@/lib/password";
import { canSendAuthEmails, markHasPassword, sendAuthLink, socialOnlyProviders } from "@/lib/auth-links";

export type ActionState = {
  status: "idle" | "error" | "success" | "confirm";
  message?: string;
  email?: string;
  fieldErrors?: Record<string, string>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function requestOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : siteUrl();
}

function friendlyAuthError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Incorrect email / Account ID or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the verification link.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "An account with this email already exists. Try signing in instead.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("weak") || m.includes("pwned")) return "This password is too weak or has appeared in a data breach. Choose a stronger one.";
  if (m.includes("same password") || m.includes("different from the old"))
    return "Your new password must be different from the current one.";
  return message;
}

// ── Sign in ─────────────────────────────────────────────────────
export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!identifier || !password) {
    return { status: "error", message: "Enter your email or Account ID and your password." };
  }

  let email = identifier.toLowerCase();
  if (!identifier.includes("@")) {
    const accountId = normaliseAccountId(identifier);
    if (!accountId) {
      return { status: "error", message: "That doesn't look like a valid Account ID (CB-XXXX-XXXX-XXXX-XXXX)." };
    }
    const resolved = await emailForAccountId(accountId).catch(() => null);
    // Same message as a wrong password, so Account IDs can't be probed.
    if (!resolved) return { status: "error", message: "Incorrect email / Account ID or password." };
    email = resolved;
  } else if (!EMAIL_RE.test(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Not verified yet: send a fresh verification link (it also signs them in when clicked).
    if (/email not confirmed/i.test(error.message) && canSendAuthEmails()) {
      const sent = await sendAuthLink("verify", { email, origin: await requestOrigin() });
      if (sent.status === "sent" || sent.status === "rate_limited") {
        return {
          status: "error",
          message: `Your email isn't verified yet. We've sent a verification link to ${email} — click it to activate your account and sign in.`,
        };
      }
    }
    // Accounts created with Google/GitHub have no password yet.
    if (/invalid login credentials/i.test(error.message)) {
      const social = await socialOnlyProviders(email);
      if (social) {
        return {
          status: "error",
          message: `This account was created with ${social.join(" / ")}, so it doesn't have a password yet. Use the ${social[0]} button above — or tap “Forgot password?” to set a password for email sign-in.`,
        };
      }
    }
    return { status: "error", message: friendlyAuthError(error.message) };
  }

  // Safety net: if the welcome email failed earlier (e.g. SMTP hiccup), retry it now.
  const userId = data.user.id;
  after(() => deliverAccountIdEmail(userId, "welcome"));

  redirect(next);
}

// ── Sign up ─────────────────────────────────────────────────────
export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const fullName = String(formData.get("fullName") ?? "").trim().replace(/\s+/g, " ");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const acceptedTerms = formData.get("terms") === "on";

  const fieldErrors: Record<string, string> = {};
  if (fullName.length < 2 || fullName.length > 80) fieldErrors.fullName = "Enter your full name (2–80 characters).";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Enter a valid email address.";
  const issues = passwordIssues(password);
  if (issues.length) fieldErrors.password = `Password needs ${issues.join(", ")}.`;
  if (password !== confirm) fieldErrors.confirmPassword = "Passwords don't match.";
  if (!acceptedTerms) fieldErrors.terms = "Please accept the Terms and Privacy Policy.";
  if (Object.keys(fieldErrors).length) {
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }

  const origin = await requestOrigin();

  if (canSendAuthEmails()) {
    const result = await sendAuthLink("signup", { email, password, fullName, origin });
    if (result.status === "exists") {
      // Signed up with Google/GitHub before: let them add a password by proving they own the inbox.
      const social = await socialOnlyProviders(email);
      if (social) {
        const link = await sendAuthLink("recovery", { email, origin });
        return {
          status: "success",
          message:
            link.status === "sent" || link.status === "rate_limited"
              ? `You already have an account with this email (created with ${social.join(" / ")}). We've emailed you a link to set a password — after that you can sign in with your email or Account ID. Or just use the ${social[0]} button.`
              : `You already have an account with this email (created with ${social.join(" / ")}). Use the ${social[0]} button to sign in.`,
        };
      }
      return { status: "error", message: "An account with this email already exists. Try signing in instead.", fieldErrors: { email: "This email is already registered." } };
    }
    if (result.status === "rate_limited") {
      return { status: "confirm", email };
    }
    if (result.status !== "sent") {
      return { status: "error", message: "We couldn't send your verification email right now. Please try again in a minute." };
    }
    // The account exists now — send the Account ID immediately, without blocking the response.
    const newUserId = result.userId;
    after(() => deliverAccountIdEmail(newUserId, "welcome"));
    return { status: "confirm", email };
  }

  // Fallback when the app has no SMTP of its own: Supabase sends the confirmation email.
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      data: { full_name: fullName },
    },
  });

  if (error) return { status: "error", message: friendlyAuthError(error.message) };

  // Supabase hides existing accounts behind a user with no identities.
  if (!data.user || data.user.identities?.length === 0) {
    return { status: "error", message: "An account with this email already exists. Try signing in instead." };
  }

  // The account exists now — send the Account ID immediately, without blocking the response.
  const userId = data.user.id;
  after(() => deliverAccountIdEmail(userId, "welcome"));

  if (data.session) redirect("/dashboard?welcome=1");
  return { status: "confirm", email };
}

// ── Password reset ──────────────────────────────────────────────
export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  let email = identifier.toLowerCase();

  if (!identifier.includes("@")) {
    const accountId = normaliseAccountId(identifier);
    email = accountId ? ((await emailForAccountId(accountId).catch(() => null)) ?? "") : "";
  }

  if (email && EMAIL_RE.test(email) && canSendAuthEmails()) {
    const result = await sendAuthLink("recovery", { email, origin: await requestOrigin() });
    if (result.status === "failed") {
      return { status: "error", message: "We couldn't send the reset email right now. Please try again in a minute." };
    }
  } else if (email && EMAIL_RE.test(email)) {
    const origin = await requestOrigin();
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });
    if (error && /rate limit|too many/i.test(error.message)) {
      return { status: "error", message: friendlyAuthError(error.message) };
    }
  } else if (identifier.includes("@")) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  // Never reveal whether an account exists.
  return {
    status: "success",
    message: "If an account matches, a secure reset link is on its way. It expires in one hour.",
  };
}

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const issues = passwordIssues(password);
  if (issues.length) return { status: "error", message: `Password needs ${issues.join(", ")}.` };
  if (password !== confirm) return { status: "error", message: "Passwords don't match." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", message: friendlyAuthError(error.message) };
  await markHasPassword(data.user.id);

  redirect("/dashboard?password=updated");
}

// ── Session ─────────────────────────────────────────────────────
export async function signOut(formData?: FormData) {
  const scope = formData?.get("scope") === "global" ? "global" : "local";
  const supabase = await createClient();
  await supabase.auth.signOut({ scope });
  revalidatePath("/", "layout");
  redirect("/login?signedOut=1");
}

// ── Profile ─────────────────────────────────────────────────────
export async function updateDisplayName(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", message: "Your session has expired. Please sign in again." };

  const fullName = String(formData.get("fullName") ?? "").trim().replace(/\s+/g, " ");
  if (fullName.length < 2 || fullName.length > 80) {
    return { status: "error", message: "Display name must be 2–80 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id);
  if (error) return { status: "error", message: "Couldn't update your name. Please try again." };
  await supabase.auth.updateUser({ data: { full_name: fullName } });

  revalidatePath("/", "layout");
  return { status: "success", message: "Display name updated." };
}

export async function emailMyAccountId(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", message: "Your session has expired. Please sign in again." };

  const result = await deliverAccountIdEmail(user.id, "reminder");
  switch (result) {
    case "sent":
      return { status: "success", message: `Account ID sent to ${user.email}.` };
    case "rate_limited":
      return { status: "error", message: "We just sent it — please wait two minutes before requesting again." };
    default:
      return { status: "error", message: "Email delivery is unavailable right now. Please try again later." };
  }
}

export async function sendPasswordResetToSelf(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user?.email) return { status: "error", message: "Your session has expired. Please sign in again." };
  const origin = await requestOrigin();
  if (canSendAuthEmails()) {
    const result = await sendAuthLink("recovery", { email: user.email, origin });
    if (result.status === "rate_limited") return { status: "error", message: "We just sent one — please wait a minute before asking again." };
    if (result.status !== "sent") return { status: "error", message: "We couldn't send the email right now. Please try again in a minute." };
    return { status: "success", message: `A secure link to set a new password was sent to ${user.email}.` };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  if (error) return { status: "error", message: friendlyAuthError(error.message) };
  return { status: "success", message: `A secure link to set a new password was sent to ${user.email}.` };
}

/** "Didn't get it?" on the check-your-inbox screen. Never reveals whether the address has an account. */
export async function resendVerification(email: string): Promise<ActionState> {
  const clean = String(email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(clean)) return { status: "error", message: "Please enter a valid email address." };
  if (!canSendAuthEmails()) return { status: "error", message: "Email delivery isn't available right now." };
  const result = await sendAuthLink("verify", { email: clean, origin: await requestOrigin() });
  if (result.status === "rate_limited") return { status: "error", message: "We just sent one — please wait a minute before asking again." };
  if (result.status === "failed") return { status: "error", message: "We couldn't send the email right now. Please try again in a minute." };
  return { status: "success", message: `A new verification link is on its way to ${clean}.` };
}
