import "server-only";
import { after } from "next/server";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  account_id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  auth_provider: string;
  account_email_sent_at: string | null;
  created_at: string;
};

/** Verified user for Server Components / actions (validated against Supabase Auth). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export type SessionUser = {
  id: string;
  email: string;
  user_metadata: Record<string, unknown>;
  app_metadata: Record<string, unknown>;
};

/**
 * Fast identity check: verifies the session JWT locally (no round trip to Supabase Auth
 * when the project uses asymmetric signing keys). The proxy has already refreshed the session.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? "",
    user_metadata: (claims.user_metadata as Record<string, unknown> | undefined) ?? {},
    app_metadata: (claims.app_metadata as Record<string, unknown> | undefined) ?? {},
  };
});

export async function requireSessionUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, account_id, email, full_name, avatar_url, auth_provider, account_email_sent_at, created_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  if (data) return data;

  // No profile yet (should never happen — the database creates it with the account): create it now
  // so every account, however it signed up, gets its unique Account ID.
  const { ensureAccountProfile, deliverAccountIdEmail } = await import("@/lib/account");
  const created = await ensureAccountProfile(user);
  if (!created) return null;
  after(() => deliverAccountIdEmail(user.id, "welcome"));
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data: fresh } = await createAdminClient()
    .from("profiles")
    .select("id, account_id, email, full_name, avatar_url, auth_provider, account_email_sent_at, created_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  return fresh;
});

/** Lightweight identity check for API routes (verifies the JWT, no extra round trip with asymmetric keys). */
export async function getApiUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export function displayName(user: Pick<User, "email" | "user_metadata">, profile?: Profile | null) {
  return (
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Student"
  );
}
