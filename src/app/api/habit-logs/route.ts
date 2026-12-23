import { NextResponse } from "next/server";
import { badRequest, parseBody, parseQuery, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { getTimezone } from "@/lib/data/settings";
import { deleteLog, listLogs, logHabit } from "@/lib/data/habit-logs";
import { requireApiSession } from "@/lib/session";
import { habitLogDeleteSchema, habitLogSchema, habitLogsQuerySchema } from "@/lib/validation/habit-logs";

/** GET /api/habit-logs?from=YYYY-MM-DD&to=YYYY-MM-DD */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, habitLogsQuerySchema);
  if (!q.ok) return q.response;
  return NextResponse.json(await listLogs(auth.userId, q.data.from, q.data.to));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, habitLogSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const today = todayFor(await getTimezone(auth.userId));
    const { habitId, day, value, data } = body.data;
    const result = await logHabit(auth.userId, habitId, { day: day ?? today, value, data }, today);
    return NextResponse.json(result, { status: 201 });
  });
}

/** DELETE /api/habit-logs?id=<log id>  (undo a log) */
export async function DELETE(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, habitLogDeleteSchema);
  if (!q.ok) return q.response;
  if (!(await deleteLog(auth.userId, q.data.id))) return badRequest("Log not found", 404);
  return NextResponse.json({ ok: true });
}
