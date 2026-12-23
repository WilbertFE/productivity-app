import { NextResponse } from "next/server";
import { parseBody, parseQuery, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { createTask, listBacklog, listPlanned } from "@/lib/data/tasks";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { taskCreateSchema, tasksQuerySchema } from "@/lib/validation/tasks";

/** GET /api/tasks?day=YYYY-MM-DD  (planned tasks)  or  ?scope=backlog  (dump + slipped tasks) */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, tasksQuerySchema);
  if (!q.ok) return q.response;

  const tz = await getTimezone(auth.userId);
  if (q.data.scope === "backlog") {
    return NextResponse.json(await listBacklog(auth.userId, todayFor(tz), tz));
  }
  return NextResponse.json(await listPlanned(auth.userId, q.data.day, tz));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, taskCreateSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    return NextResponse.json(await createTask(auth.userId, body.data, tz), { status: 201 });
  });
}
