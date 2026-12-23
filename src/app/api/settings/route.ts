import { NextResponse } from "next/server";
import { parseBody } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { settingsPatchSchema } from "@/lib/validation/settings";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await getSettings(auth.userId));
}

export async function PATCH(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, settingsPatchSchema);
  if (!body.ok) return body.response;
  return NextResponse.json(await updateSettings(auth.userId, body.data));
}
