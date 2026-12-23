import { NextResponse } from "next/server";
import { parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { moneyNow } from "@/lib/data/money/context";
import { addDebtPayment } from "@/lib/data/money/debts";
import { debtPaymentSchema } from "@/lib/validation/money";

/** A part payment on a debt. It settles itself once paid off. */
export async function POST(request: Request, ctx: RouteContext<"/api/money/debts/[id]/payments">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, debtPaymentSchema);
  if (!body.ok) return body.response;
  return withRules(async () => {
    const { today } = await moneyNow(auth.userId);
    return NextResponse.json(await addDebtPayment(auth.userId, id.data, body.data, today), { status: 201 });
  });
}
