import { addDays, diffDays, type Day } from "../dates";

// A money cycle runs from one allowance day to the day before the next one
// (for example the 5th to the 4th). With the start day set to 1 it is the
// calendar month. The start day is 1 to 28, so every month has one.

export interface Cycle {
  /** First day, inclusive. */
  start: Day;
  /** Last day, inclusive. */
  end: Day;
  /** Length in days. */
  days: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

function monthStart(year: number, month: number, startDay: number): Day {
  // Month overflow (month 0 or 13) rolls the year.
  const y = year + Math.floor((month - 1) / 12);
  const m = ((((month - 1) % 12) + 12) % 12) + 1;
  return `${y}-${pad(m)}-${pad(startDay)}`;
}

/** The cycle that contains `day`. */
export function cycleFor(day: Day, startDay: number): Cycle {
  const [y, m, d] = day.split("-").map(Number);
  const start = d >= startDay ? monthStart(y, m, startDay) : monthStart(y, m - 1, startDay);
  const [sy, sm] = start.split("-").map(Number);
  const next = monthStart(sy, sm + 1, startDay);
  return { start, end: addDays(next, -1), days: diffDays(start, next) };
}

/** The cycle before this one. */
export function previousCycle(cycle: Cycle, startDay: number): Cycle {
  return cycleFor(addDays(cycle.start, -1), startDay);
}

/** The last `count` cycles ending with the one that contains `day`, oldest first. */
export function recentCycles(day: Day, startDay: number, count: number): Cycle[] {
  const out: Cycle[] = [cycleFor(day, startDay)];
  while (out.length < count) out.unshift(previousCycle(out[0], startDay));
  return out;
}

/** Days left in the cycle, counting today. Never below 1 inside the cycle. */
export function daysLeft(cycle: Cycle, today: Day): number {
  return Math.max(1, diffDays(today, cycle.end) + 1);
}

/** The day of the month a bill falls on, clamped to the month's length (the 31st in February is the 28th). */
export function dueDateIn(year: number, month: number, dueDay: number): Day {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(dueDay, last))}`;
}

/** The date a bill is due within a cycle: the first matching day of the month on or after the cycle start. */
export function billDueDate(cycle: Cycle, dueDay: number): Day {
  const [y, m] = cycle.start.split("-").map(Number);
  // Same month as the start if the due day is on or after the start, else the next month.
  const sameMonth = dueDateIn(y, m, dueDay);
  if (sameMonth >= cycle.start) return sameMonth;
  const nextMonth = m === 12 ? [y + 1, 1] : [y, m + 1];
  return dueDateIn(nextMonth[0], nextMonth[1], dueDay);
}
