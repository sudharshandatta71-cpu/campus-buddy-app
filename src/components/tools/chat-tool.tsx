"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { Atom, BookOpenCheck, Calculator, CalendarCheck, GraduationCap } from "lucide-react";
import { Workspace } from "@/components/chat/workspace";

const SUGGESTIONS = [
  { icon: Atom, label: "Explain a concept", prompt: "Explain the difference between mitosis and meiosis." },
  { icon: Calculator, label: "Solve step by step", prompt: "Integrate x·eˣ with respect to x and show the steps." },
  { icon: CalendarCheck, label: "Plan my revision", prompt: "Make a 7-day revision plan for my Data Structures exam." },
  { icon: BookOpenCheck, label: "Quick definition", prompt: "What is Ohm's law? Give the formula and SI units." },
];

export function ChatTool({ initialPrompt, openId }: { initialPrompt?: string; openId?: string }) {
  const router = useRouter();
  const consumed = useCallback(() => router.replace("/chat"), [router]);

  return (
    <Workspace
      tool="chat"
      openId={openId}
      className="h-[calc(100dvh-4rem)] lg:h-dvh"
      endpoint="/api/ai/chat"
      storageKey="cb:chat"
      title="AI Chatbot"
      subtitle="Education-focused answers — straight to the point"
      icon={GraduationCap}
      emptyTitle="What are we learning today?"
      emptySubtitle="Ask any study question — type it or tap the mic to ask by voice. Answers are short, precise and exam-ready."
      suggestions={SUGGESTIONS}
      placeholder="Ask a study question…"
      maxChars={60000}
      messageOptions={{ thinkingLabel: "Thinking" }}
      initialPrompt={initialPrompt}
      onInitialPromptConsumed={consumed}
    />
  );
}
