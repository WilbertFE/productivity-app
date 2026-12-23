import "server-only";
import { addDays } from "../dates";
import { query } from "../db";
import { rangeBounds, type Range, type RangeBounds } from "../progress/ranges";
import {
  buildDayStats,
  habitGrid,
  habitRows,
  totalsOf,
  type DayStat,
  type HabitGrid,
  type HabitRow,
  type ProgressInput,
  type Totals,
} from "../progress/summary";
import { listCheckIns } from "./check-ins";
import { listHabits } from "./habits";
import { listLogs } from "./habit-logs";
import { getXpSummary } from "./xp";

export interface ProgressData {
  range: Range;
  bounds: RangeBounds;
  /** One entry per day in the range. */
  days: DayStat[];
  totals: Totals;
  /** null for all time, or when nothing was recorded before. */
  previousTotals: Totals | null;
  habits: HabitRow[];
  /** Every habit against every day, for the spreadsheet view. */
  grid: HabitGrid;
  xpTotal: number;
  /** Nothing has been recorded yet. */
  empty: boolean;
}

/** Streaks look back this far, so habit logs are loaded that far too. */
const LOG_LOOKBACK_DAYS = 125;

export async function firstActivityDay(userId: string): Promise<string | null> {
  const rows = await query<{ first: string | null }>(
    `select least(
        (select min(day) from check_ins where user_id = $1),
        (select min(day) from habit_logs where user_id = $1),
        (select min(day) from tasks where user_id = $1 and day is not null),
        (select min(day) from xp_events where user_id = $1)
      ) as first`,
    [userId],
  );
  return rows[0]?.first ?? null;
}

/** Everything the progress and review screens count from, for the days `lo` to `today`. */
export async function loadProgressInput(
  userId: string,
  today: string,
  lo: string,
  firstActivity: string | null,
): Promise<{ input: ProgressInput; xpTotal: number }> {
  const logsFrom = lo < addDays(today, -LOG_LOOKBACK_DAYS) ? lo : addDays(today, -LOG_LOOKBACK_DAYS);

  const [checkIns, tasks, minimumDays, habits, logs, focus, xp, xpSummary] = await Promise.all([
    listCheckIns(userId, lo, today),
    query<{ day: string; planned: number; done: number }>(
      `select day, count(*)::int as planned, count(done_at)::int as done
         from tasks where user_id = $1 and day between $2 and $3 group by day`,
      [userId, lo, today],
    ),
    query<{ day: string }>("select day from day_plans where user_id = $1 and minimum_day and day between $2 and $3", [
      userId,
      lo,
      today,
    ]),
    listHabits(userId),
    listLogs(userId, logsFrom, today),
    query<{ day: string; minutes: number }>(
      `select day, sum(value) as minutes from habit_logs
        where user_id = $1 and source = 'timer' and day between $2 and $3 group by day`,
      [userId, lo, today],
    ),
    query<{ day: string; amount: number }>(
      "select day, sum(amount)::int as amount from xp_events where user_id = $1 and day between $2 and $3 group by day",
      [userId, lo, today],
    ),
    getXpSummary(userId, today),
  ]);

  const input: ProgressInput = {
    checkIns,
    tasks,
    minimumDays: minimumDays.map((r) => r.day),
    habits,
    logs,
    focus: focus.map((f) => ({ day: f.day, minutes: Number(f.minutes) })),
    xp,
    firstActivity,
  };
  return { input, xpTotal: xpSummary.total };
}

export async function loadProgress(userId: string, today: string, range: Range): Promise<ProgressData> {
  const firstActivity = await firstActivityDay(userId);
  const bounds = rangeBounds(range, today, firstActivity);
  const lo = bounds.previous?.from ?? bounds.from;
  const { input, xpTotal } = await loadProgressInput(userId, today, lo, firstActivity);

  const days = buildDayStats(input, bounds.from, bounds.to);
  const previous = bounds.previous ? buildDayStats(input, bounds.previous.from, bounds.previous.to) : null;
  // A previous period that ended before you started has nothing to compare with.
  const comparable = previous !== null && firstActivity !== null && bounds.previous!.to >= firstActivity;

  return {
    range,
    bounds,
    days,
    totals: totalsOf(days),
    previousTotals: comparable ? totalsOf(previous!) : null,
    habits: habitRows(input, bounds.from, bounds.to),
    grid: habitGrid(input, bounds.from, bounds.to),
    xpTotal,
    empty: firstActivity === null,
  };
}
