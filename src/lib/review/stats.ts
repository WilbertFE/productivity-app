import { todayFor, type Day } from "../dates";
import type { Quadrant } from "../goals/matrix";
import type { PaceStatus } from "../goals/progress";
import type { GoalView } from "../goals/view";
import { buildDayStats, changeOf, habitRows, totalsOf, type Change, type ProgressInput, type Totals } from "../progress/summary";
import type { WeekRange } from "./week";

// The numbers behind a weekly review. Pure: it takes plain rows and returns
// plain figures. Names (habits, goals) are kept here for the page and the basic
// summary; prompt.ts decides which of them may ever leave the server.

export interface HabitMark {
  name: string;
  /** 0 to 1 */
  rate: number;
}

export interface WeekGoal {
  id: string;
  title: string;
  level: "monthly" | "weekly";
  unit: string;
  current: number;
  target: number;
  percent: number;
  /** Added to the goal during this week (can be negative after a correction). */
  gained: number;
  daysLeft: number;
  status: PaceStatus;
  quadrant: Quadrant;
  remainingPerWeek: number;
}

export interface WeekStats {
  range: WeekRange;
  /** Nothing at all was recorded in these days. */
  quiet: boolean;
  totals: Totals;
  /** The same days of the week before, or null when you had not started yet. */
  previous: Totals | null;
  tasks: { planned: number; done: number; slipped: number };
  habits: { rate: number | null; due: number; done: number; best: HabitMark | null; weakest: HabitMark | null };
  changes: {
    tasksDone: Change | null;
    habitRate: Change | null;
    checkIns: Change | null;
    focusMin: Change | null;
    xp: Change | null;
  };
  /** Active goals. */
  goals: WeekGoal[];
  /** Goals reached during this week. */
  reached: { title: string; unit: string; target: number }[];
}

export interface WeekInput {
  progress: ProgressInput;
  goals: GoalView[];
  /** Total added to each goal during the week, by goal id. */
  goalGain: Record<string, number>;
  tz: string;
}

export function weekStats(input: WeekInput, range: WeekRange, today: Day): WeekStats {
  const { progress } = input;
  const days = buildDayStats(progress, range.from, range.to);
  const totals = totalsOf(days);

  // A week before you started has nothing to compare with.
  const comparable = progress.firstActivity !== null && range.previous.to >= progress.firstActivity;
  const previous = comparable ? totalsOf(buildDayStats(progress, range.previous.from, range.previous.to)) : null;

  // Slipped = planned for a day that is over, and still not done. Today's open tasks are not slipped yet.
  const slipped = progress.tasks
    .filter((t) => t.day >= range.from && t.day <= range.to && t.day < today)
    .reduce((a, t) => a + Math.max(0, t.planned - t.done), 0);

  // Weekly habits (like gym) are judged per week, so a part-week would be unfair: leave them out of best/weakest.
  const marks = habitRows(progress, range.from, range.to)
    .filter((r) => r.kind !== "weekly" && r.rate !== null && r.of >= Math.min(3, range.days))
    .map((r): HabitMark => ({ name: r.name, rate: r.rate as number }));
  const best = marks.length >= 2 ? marks.reduce((a, b) => (b.rate > a.rate ? b : a)) : null;
  const weakest = marks.length >= 2 ? marks.reduce((a, b) => (b.rate < a.rate ? b : a)) : null;
  const spread = best !== null && weakest !== null && best.rate !== weakest.rate;

  const goals = input.goals
    .filter((g) => g.status === "active")
    .map(
      (g): WeekGoal => ({
        id: g.id,
        title: g.title,
        level: g.level,
        unit: g.metricUnit,
        current: g.current,
        target: g.targetValue,
        percent: g.progress.percent,
        gained: Math.round((input.goalGain[g.id] ?? 0) * 100) / 100,
        daysLeft: g.progress.daysLeft,
        status: g.progress.status,
        quadrant: g.quadrant,
        remainingPerWeek: g.progress.remainingPerWeek,
      }),
    );

  const reached = input.goals
    .filter((g) => {
      if (g.status !== "achieved" || !g.achievedAt) return false;
      const day = todayFor(input.tz, new Date(g.achievedAt));
      return day >= range.from && day <= range.to;
    })
    .map((g) => ({ title: g.title, unit: g.metricUnit, target: g.targetValue }));

  const quiet =
    totals.tasksPlanned === 0 &&
    totals.habitsDone === 0 &&
    totals.checkInDays === 0 &&
    totals.focusMin === 0 &&
    goals.every((g) => g.gained === 0) &&
    reached.length === 0;

  return {
    range,
    quiet,
    totals,
    previous,
    tasks: { planned: totals.tasksPlanned, done: totals.tasksDone, slipped },
    habits: {
      rate: totals.habitRate,
      due: totals.habitsDue,
      done: totals.habitsDone,
      best: spread ? best : null,
      weakest: spread ? weakest : null,
    },
    changes: {
      tasksDone: changeOf(totals.tasksDone, previous?.tasksDone ?? null, "count"),
      habitRate: changeOf(totals.habitRate, previous?.habitRate ?? null, "points"),
      checkIns: changeOf(totals.checkInDays, previous?.checkInDays ?? null, "count"),
      focusMin: changeOf(totals.focusMin, previous?.focusMin ?? null, "count"),
      xp: changeOf(totals.xp, previous?.xp ?? null, "count"),
    },
    goals,
    reached,
  };
}
