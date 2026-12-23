import { addDays, diffDays, weekStart, type Day } from "../dates";

// Which days a weekly review covers. Weeks run Monday to Sunday. The current
// week stops at today, so a Sunday-evening review sees the whole week and a
// Wednesday one sees three days. Pure: no clock, no database.

export interface WeekRange {
  /** The Monday of the week. */
  start: Day;
  from: Day;
  /** The last day covered: the Sunday, or today for the current week. */
  to: Day;
  /** How many days are covered (1 to 7). */
  days: number;
  /** The current week, not over yet. */
  partial: boolean;
  /** The same number of days at the start of the week before, to compare like with like. */
  previous: { from: Day; to: Day };
  previousStart: Day;
  /** null when this is the current week. */
  nextStart: Day | null;
}

/** The week containing `anyDay`. A day in the future is treated as today. */
export function weekRange(anyDay: Day, today: Day): WeekRange {
  const day = anyDay > today ? today : anyDay;
  const start = weekStart(day);
  const sunday = addDays(start, 6);
  const to = sunday < today ? sunday : today;
  const days = diffDays(start, to) + 1;
  const previousStart = addDays(start, -7);
  const next = addDays(start, 7);
  return {
    start,
    from: start,
    to,
    days,
    partial: to < sunday,
    previous: { from: previousStart, to: addDays(previousStart, days - 1) },
    previousStart,
    nextStart: next <= today ? next : null,
  };
}
