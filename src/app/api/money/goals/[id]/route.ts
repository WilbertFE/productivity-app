import { NextResponse } from "next/server";
import { parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteGoal, updateGoal } from "@/lib/data/money/goals";
import { goalPatchSchema } from "@/lib/validation/money";

export async function PATCH(request: Request, ctx: RouteContext<"/api/money/goals/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, goalPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await updateGoal(auth.userId, id.data, body.data)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/goals/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  return withRules(async () => {
    await deleteGoal(auth.userId, id.data);
    return NextResponse.json({ ok: true });
  });
}
