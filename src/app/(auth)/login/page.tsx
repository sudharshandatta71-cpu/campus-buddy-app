import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { enabledOAuthProviders, isSupabaseConfigured } from "@/lib/env";
import { safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  return (
    <AuthForm
      providers={enabledOAuthProviders()}
      next={safeNext(one(params.next))}
      error={one(params.error)}
      signedOut={one(params.signedOut) === "1"}
      configured={isSupabaseConfigured}
      initialMode={one(params.mode) === "signup" ? "signup" : "signin"}
    />
  );
}
