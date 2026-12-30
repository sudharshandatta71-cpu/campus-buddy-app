import { RESUME_SCHEMA, RESUME_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 120;

const LABELS: Record<string, string> = {
  fullName: "Full name",
  targetRole: "Target role and companies",
  contact: "Email and phone",
  location: "Location",
  links: "Links (LinkedIn, GitHub, portfolio)",
  education: "Degree / college education",
  schooling: "School education (Class 12 / 10)",
  technicalSkills: "Technical skills",
  softSkills: "Soft skills and languages",
  projects: "Projects",
  experience: "Internships / work experience",
  certifications: "Certifications",
  achievements: "Achievements and awards",
  activities: "Extracurriculars, leadership, volunteering",
  highlight: "What to highlight / what makes them stand out",
};

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: RESUME_SYSTEM,
    schema: RESUME_SCHEMA,
    effort: "medium",
    maxTokens: 10_000,
    build: (body) => {
      const answers = (body.answers ?? {}) as Record<string, unknown>;
      const lines = Object.entries(LABELS)
        .map(([key, label]) => [label, field(answers, key, 60_000)] as const)
        .filter(([, v]) => v)
        .map(([label, v]) => `### ${label}\n${v}`);
      if (!field(answers, "fullName", 200)) return { error: "Please enter your full name." };
      const previous = field(body, "previous", 20_000);
      const changes = field(body, "changes", 60_000);
      return [
        "The student's answers:",
        ...lines,
        previous && changes ? `\nCurrent resume draft (JSON):\n${previous}\n\nRevise it with this request: ${changes}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    },
  });
}
