import type { Metadata } from "next";
import { SummarizerTool } from "@/components/tools/summarizer-tool";

export const metadata: Metadata = { title: "Document Summarizer" };

export default async function SummarizerPage({ searchParams }: PageProps<"/summarizer">) {
  const { c } = await searchParams;
  return <SummarizerTool openId={typeof c === "string" ? c : undefined} />;
}
