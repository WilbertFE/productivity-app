import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { deleteGoal, updateGoal } from "@/lib/data/goals";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { goalPatchSchema } from "@/lib/validation/goals";

/** PATCH /api/goals/:id: edit a goal (re-checked by SMART) or change its status. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/goals/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, goalPatchSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    const result = await updateGoal(auth.userId, id.data, body.data, tz, todayFor(tz));
    if (!result.ok) {
      return NextResponse.json({ error: result.report.failures[0], report: result.report }, { status: 400 });
    }
    return NextResponse.json({ ...result.value, report: result.report });
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/goals/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;

  return withRules(async () => {
    if (!(await deleteGoal(auth.userId, id.data))) return badRequest("Goal not found", 404);
    return NextResponse.json({ ok: true });
  });
}
