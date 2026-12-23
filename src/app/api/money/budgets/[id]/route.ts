import { NextResponse } from "next/server";
import { badRequest, parseId } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteBudget } from "@/lib/data/money/budgets";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/budgets/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  if (!(await deleteBudget(auth.userId, id.data))) return badRequest("Not found", 404);
  return NextResponse.json({ ok: true });
}
