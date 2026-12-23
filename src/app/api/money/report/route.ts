import { NextResponse } from "next/server";
import { parseQuery } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { moneyNow } from "@/lib/data/money/context";
import { loadMoneyReport } from "@/lib/data/money/report";
import { reportQuerySchema } from "@/lib/validation/money";

/** GET /api/money/report?range=cycle|last|three|all */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, reportQuerySchema);
  if (!q.ok) return q.response;
  const { today } = await moneyNow(auth.userId);
  return NextResponse.json(await loadMoneyReport(auth.userId, today, q.data.range));
}
