"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PROVIDER_META } from "@/components/brand/provider-icons";
import { useToast } from "@/components/ui/toast";
import type { OAuthProvider } from "@/lib/env";
import { cn } from "@/lib/utils";

export function SocialButtons({
  providers,
  next,
  disabled,
}: {
  providers: OAuthProvider[];
  next: string;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const toast = useToast();

  if (!providers.length) return null;

  async function signInWith(provider: OAuthProvider) {
    setPending(provider);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        scopes: provider === "azure" ? "email openid profile" : undefined,
      },
    });
    if (error) {
      setPending(null);
      toast({
        kind: "error",
        title: `${PROVIDER_META[provider].label} sign-in is unavailable`,
        description: error.message.includes("not enabled")
          ? `${PROVIDER_META[provider].label} isn't enabled for this app yet.`
          : error.message,
      });
    }
  }

  return (
    <div className={cn("grid gap-2.5", providers.length === 1 ? "grid-cols-1" : providers.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {providers.map((provider, i) => {
        const { label, Icon } = PROVIDER_META[provider];
        const busy = pending === provider;
        return (
          <motion.button
            key={provider}
            type="button"
            disabled={disabled || pending !== null}
            onClick={() => signInWith(provider)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.06 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            className={cn(
              "group relative flex h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border border-maroon-900/12 bg-white/80 text-[13.5px] font-semibold text-ink-800 shadow-soft transition-colors",
              "hover:border-maroon-900/25 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60",
              "focus-visible:ring-4 focus-visible:ring-maroon-500/20 focus-visible:outline-none",
            )}
            aria-label={`Continue with ${label}`}
          >
            {busy ? <Loader2 className="size-[18px] animate-spin text-maroon-600" /> : <Icon className="size-[18px]" />}
            <span className={providers.length > 2 ? "hidden sm:inline" : ""}>{label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
