import { NextResponse } from "next/server";
import { parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteDebtPayment } from "@/lib/data/money/debts";

/** Undoes a payment. A settled debt opens again. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/debts/[id]/payments/[paymentId]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const params = await ctx.params;
  const id = parseId(params.id);
  if (!id.ok) return id.response;
  const paymentId = parseId(params.paymentId);
  if (!paymentId.ok) return paymentId.response;
  return withRules(async () => NextResponse.json(await deleteDebtPayment(auth.userId, id.data, paymentId.data)));
}
