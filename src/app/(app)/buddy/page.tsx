import type { Metadata } from "next";
import { BuddyTool } from "@/components/tools/buddy-tool";

export const metadata: Metadata = { title: "Motivational Buddy" };

export default async function Page({ searchParams }: PageProps<"/buddy">) {
  const { c } = await searchParams;
  return <BuddyTool openId={typeof c === "string" ? c : undefined} />;
}
