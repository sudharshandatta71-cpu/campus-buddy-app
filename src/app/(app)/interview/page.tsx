import type { Metadata } from "next";
import { InterviewTool } from "@/components/tools/interview-tool";

export const metadata: Metadata = { title: "AI Interview Prep" };

export default async function Page({ searchParams }: PageProps<"/interview">) {
  const { c } = await searchParams;
  return <InterviewTool openId={typeof c === "string" ? c : undefined} />;
}
