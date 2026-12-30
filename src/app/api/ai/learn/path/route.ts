import { LEARN_PATH_SCHEMA, LEARN_PATH_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 120;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: LEARN_PATH_SYSTEM,
    schema: LEARN_PATH_SCHEMA,
    effort: "medium",
    maxTokens: 12_000,
    build: (body) => {
      const skill = field(body, "skill", 200);
      if (!skill) return { error: "Tell me which skill you want to learn." };
      const level = field(body, "level", 40) || "complete beginner";
      const goal = field(body, "goal", 60_000);
      return `Skill to learn: ${skill}\nCurrent level: ${level}${goal ? `\nGoal / context: ${goal}` : ""}`;
    },
  });
}
