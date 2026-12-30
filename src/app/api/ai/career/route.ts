import { CAREER_SCHEMA, CAREER_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 180;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: CAREER_SYSTEM,
    schema: CAREER_SCHEMA,
    effort: "medium",
    maxTokens: 16_000,
    build: (body) => {
      const goal = field(body, "goal", 60_000);
      if (!goal) return { error: "Tell me the goal you want to achieve." };
      const lines = [
        `Goal: ${goal}`,
        `Current background: ${field(body, "background", 60_000) || "not specified (assume an engineering student)"}`,
        `Time available: ${field(body, "hours", 40) || "10"} hours per week`,
      ];
      const previous = field(body, "previous", 30_000);
      const changes = field(body, "changes", 60_000);
      if (previous && changes) {
        lines.push(`\nThe student already has this roadmap:\n${previous}\n\nRevise the whole roadmap to reflect this request: ${changes}`);
      }
      return lines.join("\n");
    },
  });
}
