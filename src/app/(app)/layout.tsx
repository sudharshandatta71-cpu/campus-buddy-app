import { AppShell } from "@/components/app/app-shell";
import { displayName, getProfile, requireSessionUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [user, profile] = await Promise.all([requireSessionUser(), getProfile()]);

  return (
    <AppShell
      user={{
        name: displayName(user, profile),
        email: user.email,
        avatarUrl: profile?.avatar_url ?? (user.user_metadata?.avatar_url as string | undefined) ?? null,
        accountId: profile?.account_id ?? null,
      }}
    >
      {children}
    </AppShell>
  );
}
