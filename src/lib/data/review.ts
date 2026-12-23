import "server-only";
import { activeProvider, hasGeminiKey } from "../ai/gemini";
import { query } from "../db";
import { todayFor, type Day } from "../dates";
import { RuleError } from "../errors";
import { writeReview } from "../review/generate";
import { weekStats, type WeekStats } from "../review/stats";
import { reviewSummarySchema, type ReviewSummary, type SummarySource } from "../review/summary";
import { weekRange, type WeekRange } from "../review/week";
import { listGoalViews } from "./goals";
import { firstActivityDay, loadProgressInput } from "./progress";

/** The AI helper is asked at most this many times per week (it protects a free quota). */
export const MAX_AI_RUNS = 5;
/** And not twice within this many seconds. */
export const MIN_SECONDS_BETWEEN_RUNS = 30;

interface Row {
  week_start: string;
  summary: unknown;
  summary_source: SummarySource | null;
  summary_at: string | null;
  ai_runs: number;
  note: string | null;
}

export interface SavedReview {
  summary: ReviewSummary | null;
  source: SummarySource | null;
  writtenAt: string | null;
  aiRuns: number;
  note: string | null;
}

export interface TaskTitle {
  id: string;
  title: string;
  day: Day;
}

export interface WeekReview {
  stats: WeekStats;
  saved: SavedReview;
  /** Titles are read here for the page only. They are never part of the prompt (see review/prompt.ts). */
  done: TaskTitle[];
  slipped: TaskTitle[];
  /** Whether a Gemini key is set on the server. */
  aiReady: boolean;
  maxAiRuns: number;
}

const EMPTY: SavedReview = { summary: null, source: null, writtenAt: null, aiRuns: 0, note: null };

function toSaved(row: Row | undefined): SavedReview {
  if (!row) return EMPTY;
  const parsed = reviewSummarySchema.safeParse(row.summary);
  return {
    summary: parsed.success ? parsed.data : null,
    source: parsed.success ? row.summary_source : null,
    writtenAt: parsed.success ? row.summary_at : null,
    aiRuns: row.ai_runs,
    note: row.note,
  };
}

async function readRow(userId: string, start: Day): Promise<Row | undefined> {
  const rows = await query<Row>(
    `select week_start::text as week_start, summary, summary_source, summary_at::text as summary_at, ai_runs, note
       from weekly_reviews where user_id = $1 and week_start = $2`,
    [userId, start],
  );
  return rows[0];
}

/** Works out the week's figures. Reads only; saves nothing. */
async function computeStats(userId: string, tz: string, range: WeekRange, today: Day) {
  const first = await firstActivityDay(userId);
  const [{ input }, goals, gains] = await Promise.all([
    loadProgressInput(userId, today, range.previous.from, first),
    listGoalViews(userId, tz, today),
    query<{ goal_id: string; total: string }>(
      "select goal_id, sum(amount) as total from goal_progress where user_id = $1 and day between $2 and $3 group by goal_id",
      [userId, range.from, range.to],
    ),
  ]);
  const goalGain = Object.fromEntries(gains.map((g) => [g.goal_id, Number(g.total)]));
  return weekStats({ progress: input, goals, goalGain, tz }, range, today);
}

export function rangeFor(anyDay: Day | undefined, tz: string) {
  const today = todayFor(tz);
  return { today, range: weekRange(anyDay ?? today, today) };
}

export async function loadWeekReview(userId: string, tz: string, anyDay?: Day): Promise<WeekReview> {
  const { today, range } = rangeFor(anyDay, tz);
  const [stats, row, done, slipped] = await Promise.all([
    computeStats(userId, tz, range, today),
    readRow(userId, range.start),
    query<TaskTitle>(
      `select id, title, day::text as day from tasks
        where user_id = $1 and day between $2 and $3 and done_at is not null order by day, sort_order limit 15`,
      [userId, range.from, range.to],
    ),
    query<TaskTitle>(
      `select id, title, day::text as day from tasks
        where user_id = $1 and day between $2 and $3 and day < $4 and done_at is null order by day, sort_order limit 15`,
      [userId, range.from, range.to, today],
    ),
  ]);
  return { stats, saved: toSaved(row), done, slipped, aiReady: hasGeminiKey(), maxAiRuns: MAX_AI_RUNS };
}

export interface GenerateResult {
  saved: SavedReview;
  /** Why the saved review was returned unchanged, when it was. */
  skipped: "limit" | "too_soon" | null;
}

/**
 * Writes (or rewrites) the review for a week. Asks Gemini when a key is set,
 * otherwise (and on any Gemini failure) saves the built-in basic summary.
 */
export async function generateWeekReview(userId: string, tz: string, anyDay?: Day): Promise<GenerateResult> {
  const { today, range } = rangeFor(anyDay, tz);
  const existing = await readRow(userId, range.start);
  const saved = toSaved(existing);

  if (existing && existing.ai_runs >= MAX_AI_RUNS) return { saved, skipped: "limit" };
  if (saved.writtenAt && Date.now() - Date.parse(saved.writtenAt) < MIN_SECONDS_BETWEEN_RUNS * 1000) {
    return { saved, skipped: "too_soon" };
  }

  const stats = await computeStats(userId, tz, range, today);
  const written = await writeReview(stats, activeProvider());

  // The run is counted before anything else can go wrong, so a failing key cannot be hammered.
  await query(
    `insert into weekly_reviews (user_id, week_start, summary, summary_source, summary_at, ai_runs)
          values ($1, $2, $3::jsonb, $4, now(), $5)
     on conflict (user_id, week_start) do update
       set summary = excluded.summary, summary_source = excluded.summary_source, summary_at = now(),
           ai_runs = weekly_reviews.ai_runs + $5, updated_at = now()`,
    [userId, range.start, JSON.stringify(written.summary), written.source, written.asked ? 1 : 0],
  );
  return { saved: toSaved(await readRow(userId, range.start)), skipped: null };
}

export async function saveReviewNote(userId: string, tz: string, anyDay: Day | undefined, note: string | null): Promise<SavedReview> {
  const { range } = rangeFor(anyDay, tz);
  const value = note && note.length > 0 ? note : null;
  if (value && value.length > 300) throw new RuleError("Keep it under 300 characters");
  await query(
    `insert into weekly_reviews (user_id, week_start, note) values ($1, $2, $3)
     on conflict (user_id, week_start) do update set note = excluded.note, updated_at = now()`,
    [userId, range.start, value],
  );
  return toSaved(await readRow(userId, range.start));
}
