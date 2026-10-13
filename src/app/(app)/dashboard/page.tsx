import type { Metadata } from "next";
import { Dashboard } from "@/components/app/dashboard";
import { displayName, getProfile, requireSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [user, profile, params] = await Promise.all([requireSessionUser(), getProfile(), searchParams]);

  return (
    <Dashboard
      firstName={displayName(user, profile).split(" ")[0]}
      accountId={profile?.account_id ?? null}
      welcome={params.welcome === "1"}
      passwordUpdated={params.password === "updated"}
    />
  );
}
