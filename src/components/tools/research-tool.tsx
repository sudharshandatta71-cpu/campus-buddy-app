"use client";

import { Atom, Brain, Cpu, Dna, Telescope } from "lucide-react";
import { Workspace } from "@/components/chat/workspace";

const SUGGESTIONS = [
  { icon: Cpu, label: "Computer science", prompt: "How do transformer models handle long context, and what are the main approaches to extend it?" },
  { icon: Dna, label: "Life sciences", prompt: "What is CRISPR-Cas9, how does it work, and what are its current limitations?" },
  { icon: Atom, label: "Physics", prompt: "Explain quantum entanglement and the experimental evidence for it." },
  { icon: Brain, label: "Education research", prompt: "What does research say about spaced repetition and active recall for long-term learning?" },
];

export function ResearchTool({ openId }: { openId?: string }) {
  return (
    <Workspace
      tool="research"
      openId={openId}
      className="h-[calc(100dvh-4rem)] lg:h-dvh"
      endpoint="/api/ai/research"
      storageKey="cb:research"
      title="Research Mode"
      subtitle="Deep, cited answers from Wikipedia, OpenAlex & arXiv"
      icon={Telescope}
      emptyTitle="What do you want to research?"
      emptySubtitle="Each question is searched live across Wikipedia, 250M+ peer-reviewed works on OpenAlex and arXiv preprints, then answered in depth with numbered citations you can open."
      suggestions={SUGGESTIONS}
      placeholder="Ask a research question… (attach a paper to analyse it too)"
      maxChars={60000}
      messageOptions={{ thinkingLabel: "Searching sources & reading", downloadName: "research-report.md" }}
    />
  );
}
