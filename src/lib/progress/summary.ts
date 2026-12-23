import { addDays, weekStart, weekDays, type Day } from "../dates";
import type { CheckIn } from "../checkin/types";
import { evaluateHabit, habitCountsToday, habitStreak, isDailyHabit, type HabitStreak } from "../habits/evaluate";
import { longestForgivingStreak } from "../habits/streak";
import type { Habit, HabitLog, Targets } from "../habits/types";
import { daysBetween } from "./ranges";

// Pure aggregation for the progress page. It takes plain rows and returns plain
// numbers, so it is easy to test and never touches the database or the clock.

export interface ProgressInput {
  checkIns: CheckIn[];
  /** Planned tasks per day: how many, and how many are done. */
  tasks: { day: Day; planned: number; done: number }[];
  /** Days switched to a minimum day. */
  minimumDays: Day[];
  habits: Habit[];
  logs: HabitLog[];
  /** Minutes credited by the focus timer, per day. */
  focus: { day: Day; minutes: number }[];
  xp: { day: Day; amount: number }[];
  /** First day anything was recorded. Earlier days are not "missed", they are just before you started. */
  firstActivity: Day | null;
}

export interface DayStat {
  day: Day;
  /** On or after the first recorded day. Days before that count for nothing. */
  tracked: boolean;
  checkedIn: boolean;
  mood: number | null;
  energy: number | null;
  note: string | null;
  tasksPlanned: number;
  tasksDone: number;
  habitsDue: number;
  habitsDone: number;
  focusMin: number;
  xp: number;
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

/** One entry per day from `from` to `to`. */
export function buildDayStats(input: ProgressInput, from: Day, to: Day): DayStat[] {
  const checkIns = new Map(input.checkIns.map((c) => [c.day, c]));
  const tasks = new Map(input.tasks.map((t) => [t.day, t]));
  const focus = new Map(input.focus.map((f) => [f.day, f.minutes]));
  const minimum = new Set(input.minimumDays);
  const xp = new Map<Day, number>();
  for (const e of input.xp) xp.set(e.day, (xp.get(e.day) ?? 0) + e.amount);
  const logsByHabit = groupBy(input.logs, (l) => l.habitId);
  const dailyHabits = input.habits.filter((h) => isDailyHabit(h.type));

  return daysBetween(from, to).map((day): DayStat => {
    const tracked = input.firstActivity !== null && day >= input.firstActivity;
    const minimumDay = minimum.has(day);
    let habitsDue = 0;
    let habitsDone = 0;
    if (tracked) {
      for (const habit of dailyHabits) {
        if (!habitCountsToday(habit, minimumDay)) continue;
        habitsDue++;
        if (evaluateHabit(habit, logsByHabit.get(habit.id) ?? [], day, { minimumDay }).done) habitsDone++;
      }
    }
    const check = checkIns.get(day);
    const t = tasks.get(day);
    return {
      day,
      tracked,
      checkedIn: check !== undefined,
      mood: check?.mood ?? null,
      energy: check?.energy ?? null,
      note: check?.note ?? null,
      tasksPlanned: t?.planned ?? 0,
      tasksDone: t?.done ?? 0,
      habitsDue,
      habitsDone,
      focusMin: Math.round(focus.get(day) ?? 0),
      xp: xp.get(day) ?? 0,
    };
  });
}

export interface Totals {
  trackedDays: number;
  checkInDays: number;
  tasksPlanned: number;
  tasksDone: number;
  habitsDue: number;
  habitsDone: number;
  /** 0 to 1, or null when no habit was due. */
  habitRate: number | null;
  focusMin: number;
  xp: number;
  avgMood: number | null;
  avgEnergy: number | null;
}

const average = (values: (number | null)[]): number | null => {
  const real = values.filter((v): v is number => v !== null);
  return real.length === 0 ? null : Math.round((real.reduce((a, b) => a + b, 0) / real.length) * 10) / 10;
};

export function totalsOf(days: DayStat[]): Totals {
  const sum = (pick: (d: DayStat) => number) => days.reduce((a, d) => a + pick(d), 0);
  const habitsDue = sum((d) => d.habitsDue);
  const habitsDone = sum((d) => d.habitsDone);
  return {
    trackedDays: days.filter((d) => d.tracked).length,
    checkInDays: days.filter((d) => d.checkedIn).length,
    tasksPlanned: sum((d) => d.tasksPlanned),
    tasksDone: sum((d) => d.tasksDone),
    habitsDue,
    habitsDone,
    habitRate: habitsDue === 0 ? null : habitsDone / habitsDue,
    focusMin: sum((d) => d.focusMin),
    xp: sum((d) => d.xp),
    avgMood: average(days.map((d) => d.mood)),
    avgEnergy: average(days.map((d) => d.energy)),
  };
}

// ---- weekly buckets (for long ranges) ----------------------------------------

export interface WeekBucket {
  /** Monday of the week. */
  start: Day;
  days: number;
  tasksDone: number;
  habitsDue: number;
  habitsDone: number;
  checkInDays: number;
}

export function weeklyBuckets(days: DayStat[]): WeekBucket[] {
  const weeks = groupBy(days, (d) => weekStart(d.day));
  return [...weeks.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([start, list]) => ({
      start,
      days: list.length,
      tasksDone: list.reduce((a, d) => a + d.tasksDone, 0),
      habitsDue: list.reduce((a, d) => a + d.habitsDue, 0),
      habitsDone: list.reduce((a, d) => a + d.habitsDone, 0),
      checkInDays: list.filter((d) => d.checkedIn).length,
    }));
}

// ---- per-habit rows ----------------------------------------------------------

export interface HabitRow {
  habitId: string;
  name: string;
  kind: "daily" | "weekly" | "interval";
  /** Days (or weeks) that counted, out of how many. */
  done: number;
  of: number;
  /** 0 to 1, or null when there was nothing to judge. */
  rate: number | null;
  streak: HabitStreak;
  best: number;
}

/** Streaks look back this far (days). */
const BEST_LOOKBACK = 400;

export function habitRows(input: ProgressInput, from: Day, to: Day): HabitRow[] {
  const minimum = new Set(input.minimumDays);
  const logsByHabit = groupBy(input.logs, (l) => l.habitId);
  const days = daysBetween(from, to).filter((d) => input.firstActivity !== null && d >= input.firstActivity);

  return input.habits
    .filter((h) => !h.archived)
    .map((habit): HabitRow => {
      const mine = logsByHabit.get(habit.id) ?? [];
      const streak = habitStreak(habit, mine, to);

      if (habit.type === "weekly_count") {
        const t = habit.target as Targets["weekly_count"];
        const weeks = [...new Set(days.map((d) => weekStart(d)))];
        const metWeek = (start: Day) => new Set(mine.filter((l) => weekDays(start).includes(l.day)).map((l) => l.day)).size >= t.min;
        const done = weeks.filter(metWeek).length;
        // Best run of weeks, newest first, from the first logged week.
        const first = mine.length ? weekStart(mine.reduce((a, l) => (l.day < a ? l.day : a), mine[0].day)) : null;
        const units: boolean[] = [];
        for (let w = weekStart(to); first !== null && w >= first && units.length < 60; w = addDays(w, -7)) units.push(metWeek(w));
        return {
          habitId: habit.id,
          name: habit.name,
          kind: "weekly",
          done,
          of: weeks.length,
          rate: weeks.length === 0 ? null : done / weeks.length,
          streak,
          best: Math.max(longestForgivingStreak(units), streak.count),
        };
      }

      const daily = isDailyHabit(habit.type);
      let done = 0;
      let of = 0;
      for (const day of days) {
        const minimumDay = minimum.has(day);
        if (daily && !habitCountsToday(habit, minimumDay)) continue;
        of++;
        const status = evaluateHabit(habit, mine, day, { minimumDay });
        if (daily ? status.done : status.met) done++;
      }

      const firstLog = mine.length ? mine.reduce((a, l) => (l.day < a ? l.day : a), mine[0].day) : null;
      const units: boolean[] = [];
      for (let d = to; firstLog !== null && d >= firstLog && units.length < BEST_LOOKBACK; d = addDays(d, -1)) {
        units.push(evaluateHabit(habit, mine, d).counts);
      }
      return {
        habitId: habit.id,
        name: habit.name,
        kind: daily ? "daily" : "interval",
        done,
        of,
        rate: of === 0 ? null : done / of,
        streak,
        best: Math.max(longestForgivingStreak(units), streak.count),
      };
    });
}

// ---- spreadsheet grid: every habit, every day ----------------------------------

/**
 * done: the day counted. partial: something was logged but the target was not
 * met. none: nothing yet. off: not judged (before you started, or a habit that
 * is not part of a minimum day).
 */
export type GridState = "done" | "partial" | "none" | "off";

export interface HabitGridRow {
  habitId: string;
  name: string;
  /** One state per day, in the same order as `HabitGrid.days`. */
  cells: GridState[];
}

export interface HabitGrid {
  days: Day[];
  rows: HabitGridRow[];
}

/** The grid shows at most this many of the latest days. */
export const GRID_MAX_DAYS = 92;

export function habitGrid(input: ProgressInput, from: Day, to: Day): HabitGrid {
  const minimum = new Set(input.minimumDays);
  const logsByHabit = groupBy(input.logs, (l) => l.habitId);
  const all = daysBetween(from, to);
  const days = all.length > GRID_MAX_DAYS ? all.slice(-GRID_MAX_DAYS) : all;

  const rows = input.habits
    .filter((h) => !h.archived)
    .map((habit): HabitGridRow => {
      const mine = logsByHabit.get(habit.id) ?? [];
      const loggedDays = new Set(mine.map((l) => l.day));
      const cells = days.map((day): GridState => {
        if (input.firstActivity === null || day < input.firstActivity) return "off";
        // Weekly and interval habits are not judged every day: a day is done when it was logged.
        if (!isDailyHabit(habit.type)) return loggedDays.has(day) ? "done" : "none";
        const minimumDay = minimum.has(day);
        if (!habitCountsToday(habit, minimumDay)) return "off";
        const status = evaluateHabit(habit, mine, day, { minimumDay });
        if (status.done) return "done";
        return status.logged ? "partial" : "none";
      });
      return { habitId: habit.id, name: habit.name, cells };
    });
  return { days, rows };
}

// ---- comparing two periods ---------------------------------------------------

export interface Change {
  /** Difference from the previous period (rate changes are in percentage points). */
  diff: number;
  kind: "count" | "points";
}

/** null when either side has nothing to compare. */
export function changeOf(current: number | null, previous: number | null, kind: Change["kind"]): Change | null {
  if (current === null || previous === null) return null;
  const diff = kind === "points" ? Math.round((current - previous) * 100) : current - previous;
  return { diff, kind };
}
