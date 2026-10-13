import { INTERVIEW_QUESTIONS_SCHEMA, INTERVIEW_QUESTIONS_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 90;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: INTERVIEW_QUESTIONS_SYSTEM,
    schema: INTERVIEW_QUESTIONS_SCHEMA,
    effort: "medium",
    maxTokens: 6_000,
    build: (body) => {
      const resumeText = field(body, "resumeText", 20_000);
      if (!body.document && !resumeText) return { error: "Add your resume first." };
      const count = Math.max(3, Math.min(12, Number(field(body, "count", 3)) || 8));
      return [
        resumeText ? `Candidate resume:\n${resumeText}` : "The candidate's resume is attached above.",
        `Target role: ${field(body, "role", 200) || "Software Engineer"}`,
        `Company type: ${field(body, "company", 100) || "Product-based MNC"}`,
        `Difficulty: ${field(body, "difficulty", 20) || "Medium"}`,
        `Number of questions: exactly ${count}.`,
      ].join("\n");
    },
  });
}
