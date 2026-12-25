import { NextResponse } from "next/server";
import { parseBody } from "@/lib/api";
import { removeSubscription, saveSubscription } from "@/lib/data/push";
import { requireApiSession } from "@/lib/session";
import { pushSubscribeSchema, pushUnsubscribeSchema } from "@/lib/validation/push";

/** Remembers this device for task reminders. */
export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, pushSubscribeSchema);
  if (!body.ok) return body.response;
  await saveSubscription(auth.userId, body.data);
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, pushUnsubscribeSchema);
  if (!body.ok) return body.response;
  await removeSubscription(auth.userId, body.data.endpoint);
  return NextResponse.json({ ok: true });
}
