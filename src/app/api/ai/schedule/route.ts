import { SCHEDULE_SCHEMA, SCHEDULE_SYSTEM } from "@/lib/ai/tool-prompts";
import { field, structuredRoute } from "@/lib/ai/route-utils";

export const maxDuration = 240;

const LIMITS = { daily: 31, weekly: 26, monthly: 24, yearly: 3 } as const;
const UNIT = { daily: "day", weekly: "week", monthly: "month", yearly: "year" } as const;
type PlanType = keyof typeof LIMITS;

export async function POST(request: Request) {
  return structuredRoute(request, {
    system: SCHEDULE_SYSTEM,
    schema: SCHEDULE_SCHEMA,
    effort: "medium",
    maxTokens: 60_000,
    build: (body) => {
      const about = field(body, "about", 60_000);
      if (!about) return { error: "Describe what the schedule is for." };
      const type = field(body, "type", 10) as PlanType;
      if (!(type in LIMITS)) return { error: "Choose daily, weekly, monthly or yearly." };
      const length = Math.max(1, Math.min(LIMITS[type], Number(field(body, "length", 4)) || 1));
      const start = field(body, "start", 20);
      const periods = type === "yearly" ? length * 12 : length;
      return [
        `Schedule for: ${about}`,
        `Plan type: ${type}`,
        `Length: ${length} ${UNIT[type]}${length > 1 ? "s" : ""} → produce exactly ${periods} periods${type === "yearly" ? " (one per month)" : ""}.`,
        start ? `Start date: ${start} (label each period with real dates; set "date" to the period's start date as YYYY-MM-DD).` : `No start date — use "Day 1", "Week 1", etc. and leave "date" empty.`,
        `Available study time: ${field(body, "hours", 10) || "6"} hours per day.`,
        field(body, "wake", 20) ? `Day runs from ${field(body, "wake", 20)} to ${field(body, "sleep", 20)}.` : "",
        field(body, "notes", 60_000) ? `Preferences / constraints: ${field(body, "notes", 60_000)}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    },
  });
}
