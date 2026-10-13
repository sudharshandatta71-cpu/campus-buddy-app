import type { Metadata } from "next";
import { ResumeTool } from "@/components/tools/resume-tool";

export const metadata: Metadata = { title: "Resume Builder" };

export default async function Page({ searchParams }: PageProps<"/resume">) {
  const { c } = await searchParams;
  return <ResumeTool openId={typeof c === "string" ? c : undefined} />;
}
