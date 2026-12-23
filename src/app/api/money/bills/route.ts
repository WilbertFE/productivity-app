import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { createBill, listBills } from "@/lib/data/money/bills";
import { moneyNow } from "@/lib/data/money/context";
import { billCreateSchema } from "@/lib/validation/money";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const { cycle, today } = await moneyNow(auth.userId);
  return NextResponse.json({ cycle, bills: await listBills(auth.userId, cycle, today) });
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, billCreateSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await createBill(auth.userId, body.data), { status: 201 }));
}
