import { RESUME_PARSE_SCHEMA, RESUME_PARSE_SYSTEM } from "@/lib/ai/tool-prompts";
import { structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 90;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: RESUME_PARSE_SYSTEM,
    schema: RESUME_PARSE_SCHEMA,
    effort: "low",
    maxTokens: 8_000,
    build: (body) => (body.document ? "Extract the fields from the resume above." : { error: "Upload a resume first." }),
  });
}
