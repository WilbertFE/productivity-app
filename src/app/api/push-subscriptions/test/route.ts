import { NextResponse } from "next/server";
import { badRequest } from "@/lib/api";
import { getPool } from "@/lib/db";
import { sendToUser } from "@/lib/reminders/dispatch";
import { pushConfigured, sendPush } from "@/lib/reminders/web-push";
import { requireApiSession } from "@/lib/session";

/** Sends a sample notification to your own devices. */
export async function POST() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  if (!pushConfigured()) return badRequest("Reminders are not set up on the server yet", 503);
  const message = { title: "Reminders are on", body: "This is what a task reminder looks like.", tag: "test", url: "/settings" };
  return NextResponse.json(await sendToUser(getPool(), sendPush, auth.userId, message, 300));
}
