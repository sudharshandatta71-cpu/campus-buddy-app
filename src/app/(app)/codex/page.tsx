import type { Metadata } from "next";
import { CodexTool } from "@/components/codex/codex-tool";

export const metadata: Metadata = { title: "Codex" };

export default function Page() {
  return <CodexTool />;
}
