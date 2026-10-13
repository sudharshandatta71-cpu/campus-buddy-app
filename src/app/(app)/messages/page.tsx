import type { Metadata } from "next";
import { ChatConnectTool } from "@/components/chat-connect/chat-connect-tool";
import { displayName, getProfile, requireSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Chat" };

export default async function Page() {
  const [user, profile] = await Promise.all([requireSessionUser(), getProfile()]);
  return <ChatConnectTool accountId={profile?.account_id ?? ""} name={displayName(user, profile)} />;
}
