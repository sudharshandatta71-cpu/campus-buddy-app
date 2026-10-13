import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMailerConfigured, sendMail } from "@/lib/email/mailer";
import { accountIdEmail } from "@/lib/email/templates";
import { siteUrl } from "@/lib/env";

export const ACCOUNT_ID_PATTERN = /^CB-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;

/** Normalise user input like "cb 7k2m-qx..." into the canonical CB-XXXX-XXXX-XXXX-XXXX form. */
export function normaliseAccountId(input: string) {
  let compact = input.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (compact.length === 18 && compact.startsWith("CB")) compact = compact.slice(2);
  // Crockford Base32 decoding rules for commonly confused characters.
  compact = compact.replace(/[IL]/g, "1").replace(/O/g, "0");
  if (compact.length !== 16) return null;
  const id = `CB-${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8, 12)}-${compact.slice(12)}`;
  return ACCOUNT_ID_PATTERN.test(id) ? id : null;
}

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford Base32, same as the database generator

/** A new random Account ID (80 bits), in the same format the database trigger produces. */
export function generateAccountId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = [...bytes].map((b) => ALPHABET[b % 32]).join("");
  return `CB-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12)}`;
}

type NewUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  app_metadata?: Record<string, unknown> | null;
};

/**
 * Safety net: every account must have a profile with a unique Account ID. The database trigger creates
 * it when the account is created (email, Google or GitHub); if that ever didn't happen, create it now.
 * Returns the Account ID, or null if it couldn't be created.
 */
export async function ensureAccountProfile(user: NewUser): Promise<string | null> {
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return null;
  }
  const { data: existing } = await admin.from("profiles").select("account_id").eq("id", user.id).maybeSingle();
  if (existing?.account_id) return existing.account_id as string;

  const meta = user.user_metadata ?? {};
  const name =
    [meta.full_name, meta.name, meta.user_name].find((v): v is string => typeof v === "string" && v.trim() !== "") ??
    (user.email ?? "").split("@")[0];
  const provider = typeof user.app_metadata?.provider === "string" ? (user.app_metadata.provider as string) : "email";

  for (let attempt = 0; attempt < 5; attempt++) {
    const accountId = generateAccountId();
    const { error } = await admin.from("profiles").insert({
      id: user.id,
      account_id: accountId,
      email: user.email ?? null,
      full_name: name || null,
      avatar_url: typeof meta.avatar_url === "string" ? meta.avatar_url : null,
      auth_provider: provider,
    });
    if (!error) {
      console.warn("[account] created missing profile for", user.id);
      return accountId;
    }
    // 23505 = unique violation: either the ID collided (try another) or the profile appeared meanwhile.
    const { data: now } = await admin.from("profiles").select("account_id").eq("id", user.id).maybeSingle();
    if (now?.account_id) return now.account_id as string;
    if (error.code !== "23505") {
      console.error("[account] could not create profile:", error.message);
      return null;
    }
  }
  return null;
}

type ProfileRow = {
  account_id: string;
  email: string | null;
  full_name: string | null;
  auth_provider: string;
  created_at: string;
};

const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

/**
 * Emails the user their Account ID.
 *
 * "welcome" is idempotent: the row is claimed atomically (account_email_sent_at IS NULL → now()),
 * so however many sign-in paths call this, exactly one welcome email goes out.
 * "reminder" is rate limited to one email every two minutes.
 */
export async function deliverAccountIdEmail(
  userId: string,
  kind: "welcome" | "reminder",
): Promise<"sent" | "skipped" | "rate_limited" | "failed"> {
  if (!isMailerConfigured()) {
    console.warn("[account-email] SMTP is not configured; Account ID email not sent.");
    return "failed";
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error("[account-email]", err);
    return "failed";
  }

  const now = new Date();
  let claim = admin
    .from("profiles")
    .update({ account_email_sent_at: now.toISOString() })
    .eq("id", userId);

  claim =
    kind === "welcome"
      ? claim.is("account_email_sent_at", null)
      : claim.or(
          `account_email_sent_at.is.null,account_email_sent_at.lt."${new Date(now.getTime() - RESEND_COOLDOWN_MS).toISOString()}"`,
        );

  const { data: profile, error } = await claim
    .select("account_id, email, full_name, auth_provider, created_at")
    .maybeSingle<ProfileRow>();

  if (error) {
    console.error("[account-email] claim failed:", error.message);
    return "failed";
  }
  if (!profile) return kind === "welcome" ? "skipped" : "rate_limited";
  if (!profile.email) return "skipped";

  try {
    const message = accountIdEmail({
      kind,
      name: profile.full_name ?? "",
      email: profile.email,
      accountId: profile.account_id,
      provider: profile.auth_provider,
      createdAt: new Date(profile.created_at),
      siteUrl: siteUrl(),
    });
    await sendMail({ to: profile.email, ...message });
    return "sent";
  } catch (err) {
    console.error("[account-email] send failed:", err);
    // Release the claim so the next sign-in retries the welcome email.
    if (kind === "welcome") {
      await admin.from("profiles").update({ account_email_sent_at: null }).eq("id", userId);
    }
    return "failed";
  }
}

/** Resolve an Account ID to the email address used for password sign-in. */
export async function emailForAccountId(accountId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("email")
    .eq("account_id", accountId)
    .maybeSingle<{ email: string | null }>();
  return data?.email ?? null;
}
