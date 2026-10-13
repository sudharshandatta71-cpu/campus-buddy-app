import { JOB_PROFILE_SCHEMA, JOB_PROFILE_SYSTEM } from "@/lib/ai/tool-prompts";
import { structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 90;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: JOB_PROFILE_SYSTEM,
    schema: JOB_PROFILE_SCHEMA,
    effort: "low",
    maxTokens: 4_000,
    build: (body) => (body.document ? "Build the job-search profile from the resume above." : { error: "Upload your resume first." }),
  });
}
