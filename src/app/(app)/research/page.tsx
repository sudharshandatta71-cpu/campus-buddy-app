import type { Metadata } from "next";
import { ResearchTool } from "@/components/tools/research-tool";

export const metadata: Metadata = { title: "Research Mode" };

export default async function Page({ searchParams }: PageProps<"/research">) {
  const { c } = await searchParams;
  return <ResearchTool openId={typeof c === "string" ? c : undefined} />;
}
