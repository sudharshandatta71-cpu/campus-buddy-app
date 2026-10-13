import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";
import { displayName, getProfile, requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const [user, profile] = await Promise.all([requireUser(), getProfile()]);
  const providers = Array.from(new Set((user.identities ?? []).map((i) => i.provider)));

  return (
    <ProfileView
      data={{
        name: displayName(user, profile),
        email: user.email ?? "",
        avatarUrl: profile?.avatar_url ?? (user.user_metadata?.avatar_url as string | undefined) ?? null,
        accountId: profile?.account_id ?? null,
        providers,
        createdAt: profile?.created_at ?? user.created_at,
        lastSignInAt: user.last_sign_in_at ?? null,
        emailConfirmed: Boolean(user.email_confirmed_at),
      }}
    />
  );
}
