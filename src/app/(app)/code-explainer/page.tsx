import type { Metadata } from "next";
import { CodeExplainerTool } from "@/components/tools/code-explainer-tool";

export const metadata: Metadata = { title: "Code Explainer" };

export default async function CodeExplainerPage({ searchParams }: PageProps<"/code-explainer">) {
  const { c } = await searchParams;
  return <CodeExplainerTool openId={typeof c === "string" ? c : undefined} />;
}
