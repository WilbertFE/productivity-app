import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, parseId, withRules } from "@/lib/api";
import { actOnSession } from "@/lib/data/focus";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";

const patchSchema = z.object({ action: z.enum(["pause", "resume", "advance", "skip", "stop"]) });

export async function PATCH(request: Request, ctx: RouteContext<"/api/focus-sessions/[id]">) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const id = parseId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    return NextResponse.json(await actOnSession(auth.userId, id.data, body.data.action, tz));
  });
}
