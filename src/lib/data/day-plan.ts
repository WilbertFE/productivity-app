import "server-only";
import { run, withTransaction, lockUser, query } from "../db";
import { RuleError } from "../errors";
import { getHabitByKey } from "./habits";
import { logHabitTx } from "./habit-logs";
import { awardXp } from "./xp";

export interface DayPlan {
  day: string;
  minimumDay: boolean;
  plannedAt: string | null;
  confirmedAt: string | null;
}

interface Row {
  day: string;
  minimum_day: boolean;
  planned_at: Date | null;
  confirmed_at: Date | null;
}

const toPlan = (r: Row): DayPlan => ({
  day: r.day,
  minimumDay: r.minimum_day,
  plannedAt: r.planned_at?.toISOString() ?? null,
  confirmedAt: r.confirmed_at?.toISOString() ?? null,
});

export async function getDayPlan(userId: string, day: string): Promise<DayPlan> {
  const rows = await query<Row>(
    "select day, minimum_day, planned_at, confirmed_at from day_plans where user_id = $1 and day = $2",
    [userId, day],
  );
  return rows[0] ? toPlan(rows[0]) : { day, minimumDay: false, plannedAt: null, confirmedAt: null };
}

export async function saveDayPlan(
  userId: string,
  day: string,
  change: { minimumDay?: boolean; confirm?: boolean },
  today: string,
): Promise<{ plan: DayPlan; xp: number }> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    if (change.confirm) {
      const [row] = await run<{ n: number }>(
        client,
        "select count(*)::int as n from tasks where user_id = $1 and day = $2",
        [userId, day],
      );
      if (row.n === 0) throw new RuleError("Plan at least one task before confirming", 409);
    }

    await client.query("insert into day_plans (user_id, day) values ($1, $2) on conflict do nothing", [userId, day]);
    const [saved] = await run<Row>(
      client,
      `update day_plans set
          minimum_day = coalesce($3, minimum_day),
          planned_at = case when $4::boolean then coalesce(planned_at, now()) else planned_at end,
          confirmed_at = case when $4::boolean then coalesce(confirmed_at, now()) else confirmed_at end
        where user_id = $1 and day = $2
        returning day, minimum_day, planned_at, confirmed_at`,
      [userId, day, change.minimumDay ?? null, change.confirm ?? false],
    );

    let xp = 0;
    if (change.confirm) {
      xp += await awardXp(client, userId, "plan", day, day);
      // Confirming the plan also ticks the "plan the day" habit (once the day has started).
      const habit = day <= today ? await getHabitByKey(userId, "plan_day", client) : null;
      if (habit) xp += (await logHabitTx(client, userId, habit, { day }, today)).xp;
    }
    return { plan: toPlan(saved), xp };
  });
}
