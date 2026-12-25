import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { getPool } from "@/lib/db";
import { dispatchReminders } from "@/lib/reminders/dispatch";
import { pushConfigured, sendPush } from "@/lib/reminders/web-push";

/**
 * Called every minute by the database (supabase/reminder-cron.sql). There is no
 * signed-in user here, so it is protected by a secret instead of a session.
 */
export async function POST(request: Request) {
  if (!isCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!pushConfigured()) return NextResponse.json({ error: "Push is not set up" }, { status: 503 });
  return NextResponse.json(await dispatchReminders(getPool(), sendPush));
}
