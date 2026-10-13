import type { Metadata } from "next";
import { TypingTool } from "@/components/tools/typing-tool";

export const metadata: Metadata = { title: "Typing Speed Test" };

export default function Page() {
  return <TypingTool />;
}
