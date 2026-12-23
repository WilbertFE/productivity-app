import { NextResponse } from "next/server";
import { parseBody, parseId, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { deleteWallet, updateWallet } from "@/lib/data/money/wallets";
import { walletPatchSchema } from "@/lib/validation/money";

export async function PATCH(request: Request, ctx: RouteContext<"/api/money/wallets/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, walletPatchSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await updateWallet(auth.userId, id.data, body.data)));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/money/wallets/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  return withRules(async () => {
    await deleteWallet(auth.userId, id.data);
    return NextResponse.json({ ok: true });
  });
}
