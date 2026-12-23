import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, parseQuery, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { getDayPlan, saveDayPlan } from "@/lib/data/day-plan";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { dayField } from "@/lib/validation/tasks";

const putSchema = z
  .object({
    day: dayField,
    minimumDay: z.boolean().optional(),
    confirm: z.literal(true).optional(),
  })
  .refine((v) => v.minimumDay !== undefined || v.confirm, "Nothing to change");

export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, z.object({ day: dayField }));
  if (!q.ok) return q.response;
  return NextResponse.json(await getDayPlan(auth.userId, q.data.day));
}

export async function PUT(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, putSchema);
  if (!body.ok) return body.response;
  const { day, ...change } = body.data;
  return withRules(async () => {
    const today = todayFor(await getTimezone(auth.userId));
    return NextResponse.json(await saveDayPlan(auth.userId, day, change, today));
  });
}
