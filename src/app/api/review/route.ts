import { NextResponse } from "next/server";
import { parseBody, parseQuery, withRules } from "@/lib/api";
import { generateWeekReview, loadWeekReview, saveReviewNote } from "@/lib/data/review";
import { getTimezone } from "@/lib/data/settings";
import { requireApiSession } from "@/lib/session";
import { reviewGenerateSchema, reviewNoteSchema, reviewQuerySchema } from "@/lib/validation/review";

/** GET /api/review?week=YYYY-MM-DD: a week's figures and its saved review. Saves nothing. */
export async function GET(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const query = parseQuery(request, reviewQuerySchema);
  if (!query.ok) return query.response;

  const tz = await getTimezone(auth.userId);
  return NextResponse.json(await loadWeekReview(auth.userId, tz, query.data.week));
}

/**
 * POST /api/review: write (or rewrite) the summary for a week. Uses Gemini when a key
 * is set and the basic summary otherwise or when Gemini fails. At most 5 AI runs a week,
 * and not twice within 30 seconds: past that the saved review comes back unchanged.
 */
export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, reviewGenerateSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    return NextResponse.json(await generateWeekReview(auth.userId, tz, body.data.week));
  });
}

/** PATCH /api/review: save the one-line note for a week. */
export async function PATCH(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, reviewNoteSchema);
  if (!body.ok) return body.response;

  return withRules(async () => {
    const tz = await getTimezone(auth.userId);
    return NextResponse.json(await saveReviewNote(auth.userId, tz, body.data.week, body.data.note));
  });
}
