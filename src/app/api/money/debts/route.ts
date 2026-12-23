import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { createDebt, listDebts } from "@/lib/data/money/debts";
import { debtCreateSchema } from "@/lib/validation/money";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await listDebts(auth.userId));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, debtCreateSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await createDebt(auth.userId, body.data), { status: 201 }));
}
