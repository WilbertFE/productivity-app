import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { createWallet, listWallets } from "@/lib/data/money/wallets";
import { walletCreateSchema } from "@/lib/validation/money";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await listWallets(auth.userId));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, walletCreateSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await createWallet(auth.userId, body.data), { status: 201 }));
}
