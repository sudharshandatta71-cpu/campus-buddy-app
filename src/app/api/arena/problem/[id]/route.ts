import { getApiUserId } from "@/lib/auth";
import { getProblem, toPublic } from "@/lib/arena/problem";

export const maxDuration = 120;

/** Problem statement and samples (hidden tests stay on the server). Prepared on first open. */
export async function GET(_request: Request, ctx: RouteContext<"/api/arena/problem/[id]">) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Unknown problem." }, { status: 404 });
  try {
    const p = await getProblem(id);
    if (!p) return Response.json({ error: "Unknown problem." }, { status: 404 });
    return Response.json(toPublic(p.row, p.detail));
  } catch (err) {
    console.error("[arena] prepare", id, err);
    return Response.json({ error: err instanceof Error ? err.message : "Couldn't load this problem." }, { status: 503 });
  }
}
