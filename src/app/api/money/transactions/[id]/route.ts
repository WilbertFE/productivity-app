import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteTransaction, updateTransaction } from "@/lib/data/money/transactions";
import { transactionPatchSchema } from "@/lib/validation/money";

export async function PATCH(request: Request, ctx: RouteContext<"/api/money/transactions/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, transactionPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await updateTransaction(auth.userId, id.data, body.data)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/transactions/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  if (!(await deleteTransaction(auth.userId, id.data))) return badRequest("Not found", 404);
  return NextResponse.json({ ok: true });
}
