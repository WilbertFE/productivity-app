import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteBill, updateBill } from "@/lib/data/money/bills";
import { billPatchSchema } from "@/lib/validation/money";

export async function PATCH(request: Request, ctx: RouteContext<"/api/money/bills/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, billPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await updateBill(auth.userId, id.data, body.data)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/bills/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  if (!(await deleteBill(auth.userId, id.data))) return badRequest("Not found", 404);
  return NextResponse.json({ ok: true });
}
