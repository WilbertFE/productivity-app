import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withRules } from "@/lib/api";
import { getActiveSession, startSession } from "@/lib/data/focus";
import { getSettings } from "@/lib/data/settings";
import { PRESET_IDS, sessionConfig } from "@/lib/focus/presets";
import type { FocusResponse } from "@/lib/focus/types";
import { requireApiSession } from "@/lib/session";

const startSchema = z.object({
  taskId: z.uuid().nullish(),
  preset: z.enum(PRESET_IDS).optional(),
  countsAsStudy: z.boolean().optional(),
});

/** The running or paused session, if any. */
export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body: FocusResponse = { session: await getActiveSession(auth.userId), serverNow: Date.now(), xp: 0, studyMinutes: 0 };
  return NextResponse.json(body);
}

/** Starts a session with the chosen preset, or the lengths saved in settings. */
export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const input = await parseBody(request, startSchema);
  if (!input.ok) return input.response;

  return withRules(async () => {
    const settings = await getSettings(auth.userId);
    const session = await startSession(
      auth.userId,
      input.data.taskId ?? null,
      sessionConfig(settings.timer, input.data.preset, input.data.countsAsStudy),
    );
    const body: FocusResponse = { session, serverNow: Date.now(), xp: 0, studyMinutes: 0 };
    return NextResponse.json(body, { status: 201 });
  });
}
