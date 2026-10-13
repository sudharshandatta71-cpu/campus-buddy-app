"use client";

import { Globe, GraduationCap, HeartPulse, ShoppingBag, Utensils } from "lucide-react";
import { Workspace } from "@/components/chat/workspace";
import { ToolDirectory } from "@/components/tools/tool-directory";

const SUGGESTIONS = [
  {
    icon: GraduationCap,
    label: "Campus marketplace",
    prompt: "A marketplace where college students buy and sell used textbooks, with chat between buyer and seller.",
  },
  {
    icon: Utensils,
    label: "Canteen pre-order",
    prompt: "A college canteen website where students pre-order food, pay online and get notified when it's ready.",
  },
  {
    icon: HeartPulse,
    label: "Fitness tracker",
    prompt: "A personal fitness tracker with workout logging, progress charts and an AI coach that suggests plans.",
  },
  {
    icon: ShoppingBag,
    label: "Portfolio + shop",
    prompt: "A stunning portfolio website for a digital artist with a gallery and a shop for selling prints.",
  },
];

export function WebStudioTool({ openId }: { openId?: string }) {
  return (
    <>
      <div className="px-0 pt-0 lg:px-6 lg:pt-6">
        <Workspace
          tool="web-studio"
          openId={openId}
          className="h-[calc(100dvh-4rem)] overflow-hidden border-maroon-900/10 bg-beige-100/40 lg:h-[calc(100dvh-3rem)] lg:rounded-[32px] lg:border lg:shadow-lift"
          endpoint="/api/ai/web-studio"
          storageKey="cb:web-studio"
          title="AI Web Development Studio"
          subtitle="Idea → full build plan → deployment → AI build prompt"
          icon={Globe}
          emptyTitle="Describe your website idea"
          emptySubtitle="Get a zero-to-hero blueprint: tech stack, database, free API keys, step-by-step build guide, GitHub push, deployment and a ready-to-paste AI build prompt. Keep chatting to customise it."
          suggestions={SUGGESTIONS}
          placeholder="Describe your website idea, or tell me what to change…"
          maxChars={10000}
          messageOptions={{ thinkingLabel: "Designing your blueprint", inlineMath: false, downloadName: "website-blueprint.md" }}
        />
      </div>
      <ToolDirectory />
    </>
  );
}
