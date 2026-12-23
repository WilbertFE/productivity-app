import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, withRules } from "@/lib/api";
import { todayFor } from "@/lib/dates";
import { getTimezone } from "@/lib/data/settings";
import { deleteTask, updateTask } from "@/lib/data/tasks";
import { requireApiSession } from "@/lib/session";
import { taskPatchSchema } from "@/lib/validation/tasks";

export async function PATCH(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, taskPatchSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    return NextResponse.json(await updateTask(auth.userId, id.data, body.data, tz, todayFor(tz)));
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  if (!(await deleteTask(auth.userId, id.data))) return badRequest("Task not found", 404);
  return NextResponse.json({ ok: true });
}
