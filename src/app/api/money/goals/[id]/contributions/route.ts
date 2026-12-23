import { NextResponse } from "next/server";
import { parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { moneyNow } from "@/lib/data/money/context";
import { contributeToGoal } from "@/lib/data/money/goals";
import { goalContributionSchema } from "@/lib/validation/money";

/** Puts money aside for a goal. It leaves the wallet you pick. */
export async function POST(request: Request, ctx: RouteContext<"/api/money/goals/[id]/contributions">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, goalContributionSchema);
  if (!body.ok) return body.response;
  return withRules(async () => {
    const { today } = await moneyNow(auth.userId);
    return NextResponse.json(await contributeToGoal(auth.userId, id.data, body.data, today), { status: 201 });
  });
}
