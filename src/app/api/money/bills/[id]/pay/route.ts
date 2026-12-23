import { NextResponse } from "next/server";
import { parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { payBill } from "@/lib/data/money/bills";
import { moneyNow } from "@/lib/data/money/context";
import { billPaySchema } from "@/lib/validation/money";

/** Marks the bill paid for the current cycle by recording the expense. */
export async function POST(request: Request, ctx: RouteContext<"/api/money/bills/[id]/pay">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  // An empty body is fine: the bill's own wallet and amount are used.
  const raw = await request.text();
  const body = await parseBody(new Request(request.url, { method: "POST", body: raw === "" ? "{}" : raw }), billPaySchema);
  if (!body.ok) return body.response;
  return withRules(async () => {
    const { cycle, today } = await moneyNow(auth.userId);
    return NextResponse.json(await payBill(auth.userId, id.data, body.data, cycle, today), { status: 201 });
  });
}
