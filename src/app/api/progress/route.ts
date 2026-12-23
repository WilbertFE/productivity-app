import { NextResponse } from "next/server";
import { parseQuery } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { getTimezone } from "@/lib/data/settings";
import { loadProgress } from "@/lib/data/progress";
import { requireApiSession } from "@/lib/session";
import { progressQuerySchema } from "@/lib/validation/progress";

/** GET /api/progress?range=week|month|quarter|all */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, progressQuerySchema);
  if (!q.ok) return q.response;
  const today = todayFor(await getTimezone(auth.userId));
  return NextResponse.json(await loadProgress(auth.userId, today, q.data.range));
}
