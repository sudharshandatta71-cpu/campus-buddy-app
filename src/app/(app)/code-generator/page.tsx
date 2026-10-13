import type { Metadata } from "next";
import { CodeGeneratorTool } from "@/components/tools/code-generator-tool";

export const metadata: Metadata = { title: "AI Code Generator" };

export default async function CodeGeneratorPage({ searchParams }: PageProps<"/code-generator">) {
  const { c } = await searchParams;
  return <CodeGeneratorTool openId={typeof c === "string" ? c : undefined} />;
}
