import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, parseQuery, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { addProgress, deleteProgress } from "@/lib/data/goals";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { goalProgressDeleteSchema, goalProgressInputSchema } from "@/lib/validation/goals";

/** POST /api/goals/:id/progress  { amount, day?, note? }: adds to the current value. */
export async function POST(request: Request, ctx: RouteContext<"/api/goals/[id]/progress">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, goalProgressInputSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    return NextResponse.json(await addProgress(auth.userId, id.data, body.data, tz, todayFor(tz)), { status: 201 });
  });
}

/** DELETE /api/goals/:id/progress?id=<entry id>: undo one entry. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/goals/[id]/progress">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const q = parseQuery(request, goalProgressDeleteSchema);
  if (!q.ok) return q.response;
  if (!(await deleteProgress(auth.userId, id.data, q.data.id))) return badRequest("Entry not found", 404);
  return NextResponse.json({ ok: true });
}
