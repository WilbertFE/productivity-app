import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { listBudgets, upsertBudget } from "@/lib/data/money/budgets";
import { moneyNow } from "@/lib/data/money/context";
import { budgetUpsertSchema } from "@/lib/validation/money";

/** The budgets with how much of each is used in the current cycle. */
export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const { cycle } = await moneyNow(auth.userId);
  return NextResponse.json({ cycle, budgets: await listBudgets(auth.userId, cycle) });
}

/** Sets the monthly limit for a category (replaces the earlier one). */
export async function PUT(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, budgetUpsertSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await upsertBudget(auth.userId, body.data)));
}
