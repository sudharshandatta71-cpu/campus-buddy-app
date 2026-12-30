import { INTERVIEW_EVAL_SCHEMA, INTERVIEW_EVAL_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 180;

type QA = { question?: string; expected_points?: string[]; transcript?: string; seconds?: number; wpm?: number; fillers?: number };

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: INTERVIEW_EVAL_SYSTEM,
    schema: INTERVIEW_EVAL_SCHEMA,
    effort: "high",
    maxTokens: 20_000,
    maxDocs: 8,
    build: (body) => {
      const qa = Array.isArray(body.qa) ? (body.qa as QA[]).slice(0, 12) : [];
      if (!qa.length) return { error: "No answers to evaluate." };
      const frames = Array.isArray(body.documents) ? body.documents.length : 0;
      const blocks = qa.map((x, i) =>
        [
          `### Question ${i + 1}: ${String(x.question ?? "").slice(0, 2000)}`,
          `Strong answer covers: ${(x.expected_points ?? []).map((p) => String(p).slice(0, 500)).join("; ")}`,
          `Candidate answer (speech-to-text transcript): ${String(x.transcript ?? "").trim().slice(0, 60_000) || "(no answer given)"}`,
          `Metrics: ${Math.round(Number(x.seconds) || 0)} s, ${Math.round(Number(x.wpm) || 0)} words/min, ${Math.round(Number(x.fillers) || 0)} filler words`,
        ].join("\n"),
      );
      return [
        `Role: ${field(body, "role", 200) || "Software Engineer"} · Company type: ${field(body, "company", 100) || "MNC"}`,
        frames ? `${frames} webcam snapshot(s) taken during the answers are attached above (in question order).` : "No webcam snapshots are available.",
        ...blocks,
        `Return exactly ${qa.length} items in per_question, in the same order.`,
      ].join("\n\n");
    },
  });
}
