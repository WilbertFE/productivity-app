import { NextResponse } from "next/server";
import { badRequest, isUniqueViolation, parseBody, parseQuery } from "@/lib/api";
import { createHabit, listHabits } from "@/lib/data/habits";
import { habitInputSchema } from "@/lib/habits/types";
import { requireApiSession } from "@/lib/session";
import { z } from "zod";

const listQuery = z.object({ archived: z.enum(["0", "1"]).optional() });

export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const q = parseQuery(request, listQuery);
  if (!q.ok) return q.response;
  return NextResponse.json(await listHabits(auth.userId, { includeArchived: q.data.archived === "1" }));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, habitInputSchema);
  if (!body.ok) return body.response;
  try {
    return NextResponse.json(await createHabit(auth.userId, body.data), { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) return badRequest("Another habit already has that role", 409);
    throw err;
  }
}
