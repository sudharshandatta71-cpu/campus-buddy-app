"use client";

import { CloudRain, Flame, HeartHandshake, Moon, Target } from "lucide-react";
import { Workspace } from "@/components/chat/workspace";

const SUGGESTIONS = [
  { icon: CloudRain, label: "Feeling low", prompt: "I failed my exam and I feel like I'm not good enough." },
  { icon: Flame, label: "Need motivation", prompt: "I keep procrastinating and can't start studying. Help me get going." },
  { icon: Target, label: "Lost focus", prompt: "I've drifted away from my goals this month. How do I get back on track?" },
  { icon: Moon, label: "Just talk", prompt: "Hey Buddy, can we just talk for a bit? It's been a long day." },
];

export function BuddyTool({ openId }: { openId?: string }) {
  return (
    <Workspace
      tool="buddy"
      openId={openId}
      className="h-[calc(100dvh-4rem)] lg:h-dvh"
      endpoint="/api/ai/buddy"
      storageKey="cb:buddy"
      title="Motivational Buddy"
      subtitle="Your loyal friend — always in your corner"
      icon={HeartHandshake}
      emptyTitle="Hey, I'm here for you 💛"
      emptySubtitle="Tell me what's on your mind — a tough day, a setback, or a big goal. I'll listen, cheer you on and help you take the next small step."
      suggestions={SUGGESTIONS}
      placeholder="Talk to Buddy… (type or use the mic)"
      maxChars={60000}
      messageOptions={{ thinkingLabel: "Buddy is typing" }}
    />
  );
}
