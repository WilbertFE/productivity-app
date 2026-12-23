import { NextResponse } from "next/server";
import { parseBody } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { getMoneySettings, updateMoneySettings } from "@/lib/data/money/settings";
import { moneySettingsPatchSchema } from "@/lib/validation/money";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await getMoneySettings(auth.userId));
}

export async function PATCH(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, moneySettingsPatchSchema);
  if (!body.ok) return body.response;
  return NextResponse.json(await updateMoneySettings(auth.userId, body.data));
}
