import { NextResponse } from "next/server";
import { badRequest, parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteCategory, updateCategory } from "@/lib/data/money/categories";
import { categoryPatchSchema } from "@/lib/validation/money";

export async function PATCH(request: Request, ctx: RouteContext<"/api/money/categories/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, categoryPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await updateCategory(auth.userId, id.data, body.data)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/categories/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  if (!(await deleteCategory(auth.userId, id.data))) return badRequest("Not found", 404);
  return NextResponse.json({ ok: true });
}
