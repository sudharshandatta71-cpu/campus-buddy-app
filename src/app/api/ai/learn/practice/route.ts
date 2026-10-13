import { LEARN_PRACTICE_SCHEMA, LEARN_PRACTICE_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 120;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: LEARN_PRACTICE_SYSTEM,
    schema: LEARN_PRACTICE_SCHEMA,
    effort: "medium",
    maxTokens: 10_000,
    build: (body) => {
      const skill = field(body, "skill", 200);
      const topics = Array.isArray(body.topics) ? body.topics.filter((t): t is string => typeof t === "string").slice(0, 30) : [];
      const index = Number(body.index);
      if (!skill || !topics.length || !Number.isInteger(index) || index < 0 || index >= topics.length) {
        return { error: "Missing topic information." };
      }
      const earlier = topics.slice(0, index);
      return [
        `Skill: ${skill}`,
        `CURRENT topic (#${index + 1}): ${topics[index]}`,
        earlier.length ? `EARLIER topics already learned: ${earlier.join("; ")}` : "This is the first topic, so hard questions should go deeper into it instead of connecting to earlier topics.",
      ].join("\n");
    },
  });
}
