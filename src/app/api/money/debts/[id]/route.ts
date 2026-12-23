import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteDebt, updateDebt } from "@/lib/data/money/debts";
import { debtPatchSchema } from "@/lib/validation/money";

export async function PATCH(request: Request, ctx: RouteContext<"/api/money/debts/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, debtPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await updateDebt(auth.userId, id.data, body.data)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/debts/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  if (!(await deleteDebt(auth.userId, id.data))) return badRequest("Not found", 404);
  return NextResponse.json({ ok: true });
}
