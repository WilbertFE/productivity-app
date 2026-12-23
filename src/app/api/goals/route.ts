import { NextResponse } from "next/server";
import { parseBody, parseQuery, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { createGoal, listGoalViews } from "@/lib/data/goals";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { goalCreateSchema, goalsQuerySchema } from "@/lib/validation/goals";

/** GET /api/goals  (every goal, with its quadrant and progress)  or  ?status=active */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, goalsQuerySchema);
  if (!q.ok) return q.response;
  const tz = await getTimezone(auth.userId);
  const goals = await listGoalViews(auth.userId, tz, todayFor(tz));
  return NextResponse.json(q.data.status === "active" ? goals.filter((g) => g.status === "active") : goals);
}

/** POST /api/goals: saves a goal only if it passes the SMART check. 400 with the per-letter report if not. */
export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, goalCreateSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    const result = await createGoal(auth.userId, body.data, tz, todayFor(tz));
    if (!result.ok) {
      return NextResponse.json({ error: result.report.failures[0], report: result.report }, { status: 400 });
    }
    return NextResponse.json({ goal: result.value, report: result.report }, { status: 201 });
  });
}
