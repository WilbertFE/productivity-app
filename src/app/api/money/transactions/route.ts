import { NextResponse } from "next/server";
import { parseBody, withRules, parseQuery } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { moneyNow } from "@/lib/data/money/context";
import { createTransaction, listTransactions } from "@/lib/data/money/transactions";
import { transactionCreateSchema, transactionQuerySchema } from "@/lib/validation/money";

export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, transactionQuerySchema);
  if (!q.ok) return q.response;
  return NextResponse.json(await listTransactions(auth.userId, q.data));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, transactionCreateSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await createTransaction(auth.userId, body.data, (await moneyNow(auth.userId)).today), { status: 201 }));
}
