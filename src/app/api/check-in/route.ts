import { NextResponse } from "next/server";
import { parseBody, parseQuery, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { checkInToday, deleteCheckIn, getCheckInSummary, listCheckIns, updateCheckIn } from "@/lib/data/check-ins";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { checkInCreateSchema, checkInPatchSchema, checkInQuerySchema } from "@/lib/validation/check-in";

/** GET /api/check-in  (today + streaks)  or  ?from=YYYY-MM-DD&to=YYYY-MM-DD  (a range) */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, checkInQuerySchema);
  if (!q.ok) return q.response;

  if ("from" in q.data) return NextResponse.json(await listCheckIns(auth.userId, q.data.from, q.data.to));
  const today = todayFor(await getTimezone(auth.userId));
  return NextResponse.json(await getCheckInSummary(auth.userId, today));
}

/** Check in for today. Safe to repeat. */
export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, checkInCreateSchema);
  if (!body.ok) return body.response;
  const today = todayFor(await getTimezone(auth.userId));
  return NextResponse.json(await checkInToday(auth.userId, today, body.data), { status: 201 });
}

/** Change today's mood, energy or note. */
export async function PATCH(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, checkInPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => {
    const today = todayFor(await getTimezone(auth.userId));
    return NextResponse.json(await updateCheckIn(auth.userId, today, body.data));
  });
}

/** Undo today's check-in. */
export async function DELETE() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const today = todayFor(await getTimezone(auth.userId));
  await deleteCheckIn(auth.userId, today);
  return NextResponse.json({ ok: true });
}
