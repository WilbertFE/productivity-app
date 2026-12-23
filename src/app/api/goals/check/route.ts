import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { previewSmart } from "@/lib/data/goals";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { goalCheckSchema } from "@/lib/validation/goals";

/** POST /api/goals/check: the SMART checklist for a goal being written. Saves nothing. */
export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, goalCheckSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const today = todayFor(await getTimezone(auth.userId));
    return NextResponse.json(await previewSmart(auth.userId, body.data, today));
  });
}
