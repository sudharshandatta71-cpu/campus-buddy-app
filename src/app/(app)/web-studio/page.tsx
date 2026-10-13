import type { Metadata } from "next";
import { WebStudioTool } from "@/components/tools/web-studio-tool";

export const metadata: Metadata = { title: "AI Web Development Studio" };

export default async function WebStudioPage({ searchParams }: PageProps<"/web-studio">) {
  const { c } = await searchParams;
  return <WebStudioTool openId={typeof c === "string" ? c : undefined} />;
}
