import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/session";
import { moneyNow } from "@/lib/data/money/context";
import { loadOverview } from "@/lib/data/money/overview";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const { today } = await moneyNow(auth.userId);
  return NextResponse.json(await loadOverview(auth.userId, today));
}
