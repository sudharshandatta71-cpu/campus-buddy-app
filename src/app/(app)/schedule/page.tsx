import type { Metadata } from "next";
import { ScheduleTool } from "@/components/tools/schedule-tool";

export const metadata: Metadata = { title: "Schedule Generator" };

export default async function Page({ searchParams }: PageProps<"/schedule">) {
  const { c } = await searchParams;
  return <ScheduleTool openId={typeof c === "string" ? c : undefined} />;
}
