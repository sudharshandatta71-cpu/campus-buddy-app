import type { Metadata } from "next";
import { ChatTool } from "@/components/tools/chat-tool";

export const metadata: Metadata = { title: "AI Chatbot" };

export default async function ChatPage({ searchParams }: PageProps<"/chat">) {
  const { q, c } = await searchParams;
  const prompt = typeof q === "string" ? q.slice(0, 8000) : undefined;
  return <ChatTool initialPrompt={prompt} openId={typeof c === "string" ? c : undefined} />;
}
