import "server-only";
import { query, run, lockUser, withTransaction, type Queryable } from "../db";
import { addDays, diffDays } from "../dates";
import { RuleError } from "../errors";
import { evaluateHabit, isSinglePerDay, sleepChecks } from "../habits/evaluate";
import type { Habit, HabitLog, Targets } from "../habits/types";
import { getHabit } from "./habits";
import { awardXp } from "./xp";

interface Row {
  id: string;
  habit_id: string;
  day: string;
  value: number;
  data: HabitLog["data"];
  source: HabitLog["source"];
}

const COLS = "id, habit_id, day, value, data, source";

const toLog = (r: Row): HabitLog => ({
  id: r.id,
  habitId: r.habit_id,
  day: r.day,
  value: Number(r.value),
  data: r.data,
  source: r.source,
});

/** All of a user's habit logs from `from` to `to` (inclusive), oldest first. */
export async function listLogs(userId: string, from: string, to: string, db?: Queryable): Promise<HabitLog[]> {
  const sql = `select ${COLS} from habit_logs where user_id = $1 and day between $2 and $3 order by day, created_at`;
  const rows = db ? await run<Row>(db, sql, [userId, from, to]) : await query<Row>(sql, [userId, from, to]);
  return rows.map(toLog);
}

export interface LogInput {
  day: string;
  value?: number;
  data?: { bedTime: string; wakeTime: string } | null;
  source?: HabitLog["source"];
  /** Makes a timer log idempotent: the same ref is never added twice. */
  sessionRef?: string;
}

/** The numeric value to store, after checking it makes sense for the habit type. */
function valueFor(habit: Habit, input: LogInput): number {
  const v = input.value;
  switch (habit.type) {
    case "check":
    case "weekly_count":
    case "interval":
      return 1;
    case "quantity":
    case "duration":
      if (v === undefined || v <= 0) throw new RuleError("Enter an amount above zero", 400);
      if (habit.type === "duration" && v > 1440) throw new RuleError("A day only has 1440 minutes", 400);
      return v;
    case "limit":
      if (v === undefined) throw new RuleError("Enter how many minutes", 400);
      if (v > 1440) throw new RuleError("A day only has 1440 minutes", 400);
      return v;
    case "daily_ratio":
      if (v !== 0 && v !== 1) throw new RuleError("Choose yes or no", 400);
      return v;
    case "sleep": {
      const checks = sleepChecks(habit.target as Targets["sleep"], input.data ?? null);
      if (!checks) throw new RuleError("Enter both a bed time and a wake time", 400);
      return checks.hours;
    }
  }
}

/**
 * Adds a log inside an existing transaction and awards XP if it earned any.
 * `today` is the user's current local day.
 */
export async function logHabitTx(
  db: Queryable,
  userId: string,
  habit: Habit,
  input: LogInput,
  today: string,
): Promise<{ log: HabitLog; xp: number }> {
  if (input.day > today) throw new RuleError("You cannot log a day that has not happened yet", 400);
  if (diffDays(input.day, today) > 30) throw new RuleError("You can only change the last 30 days", 400);

  const value = valueFor(habit, input);
  const source = input.source ?? "manual";

  if (isSinglePerDay(habit.type)) {
    await db.query("delete from habit_logs where user_id = $1 and habit_id = $2 and day = $3", [userId, habit.id, input.day]);
  }

  const [row] = await run<Row>(
    db,
    `insert into habit_logs (user_id, habit_id, day, value, data, source, session_ref)
     values ($1, $2, $3, $4, $5::jsonb, $6, $7)
     on conflict (habit_id, session_ref) where session_ref is not null do nothing
     returning ${COLS}`,
    [userId, habit.id, input.day, value, habit.type === "sleep" ? JSON.stringify(input.data) : null, source, input.sessionRef ?? null],
  );
  if (!row) throw new RuleError("That was already added", 409);

  // XP: judged on the habit's own recent logs and that day's minimum-day setting.
  const logs = await listLogs(userId, addDays(input.day, -14), input.day, db);
  const [plan] = await run<{ minimum_day: boolean }>(db, "select minimum_day from day_plans where user_id = $1 and day = $2", [userId, input.day]);
  const status = evaluateHabit(habit, logs, input.day, { minimumDay: plan?.minimum_day ?? false });
  let xp = 0;
  if (status.earnsXp) {
    xp = status.metFull
      ? await awardXp(db, userId, "habit", status.xpRef, input.day)
      : await awardXp(db, userId, "habitMinimum", status.xpRef, input.day);
  }
  return { log: toLog(row), xp };
}

export async function logHabit(
  userId: string,
  habitId: string,
  input: LogInput,
  today: string,
): Promise<{ log: HabitLog; xp: number }> {
  const habit = await getHabit(userId, habitId);
  if (!habit || habit.archived) throw new RuleError("Habit not found", 404);
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    return logHabitTx(client, userId, habit, input, today);
  });
}

export async function deleteLog(userId: string, id: string): Promise<boolean> {
  const rows = await query<{ id: string }>("delete from habit_logs where user_id = $1 and id = $2 returning id", [userId, id]);
  return rows.length > 0;
}
