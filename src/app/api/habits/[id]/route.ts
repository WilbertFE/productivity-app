import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, isUniqueViolation, parseBody, parseId } from "@/lib/api";
import { getHabit, updateHabit } from "@/lib/data/habits";
import { parseMinimum, parseTarget } from "@/lib/habits/types";
import { requireApiSession } from "@/lib/session";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  key: z
    .string()
    .regex(/^[a-z0-9_]{1,40}$/)
    .nullable()
    .optional(),
  isCore: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  archived: z.boolean().optional(),
  target: z.record(z.string(), z.unknown()).optional(),
  minimum: z.record(z.string(), z.unknown()).nullable().optional(),
});

export async function PATCH(request: Request, ctx: RouteContext<"/api/habits/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  if (!id.ok) return id.response;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;

  const habit = await getHabit(auth.userId, id.data);
  if (!habit) return badRequest("Habit not found", 404);

  // target / minimum must match the habit's (unchangeable) type.
  const changes = { ...body.data };
  if (changes.target) {
    const parsed = parseTarget(habit.type, changes.target);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid target");
    changes.target = parsed.data;
  }
  if (changes.minimum !== undefined) {
    const parsed = parseMinimum(habit.type, changes.minimum);
    if (!parsed.success) return badRequest("Invalid minimum for this habit type");
    changes.minimum = parsed.data;
  }

  try {
    const updated = await updateHabit(auth.userId, id.data, changes);
    return NextResponse.json(updated);
  } catch (err) {
    if (isUniqueViolation(err)) return badRequest("Another habit already has that role", 409);
    throw err;
  }
}

/** Archives the habit (its history stays). */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/habits/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  if (!id.ok) return id.response;
  const updated = await updateHabit(auth.userId, id.data, { archived: true });
  if (!updated) return badRequest("Habit not found", 404);
  return NextResponse.json(updated);
}
