import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { createGoal, listGoals } from "@/lib/data/money/goals";
import { goalCreateSchema } from "@/lib/validation/money";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await listGoals(auth.userId));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, goalCreateSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await createGoal(auth.userId, body.data), { status: 201 }));
}
