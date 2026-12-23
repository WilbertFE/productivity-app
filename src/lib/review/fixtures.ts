import type { Habit, HabitLog } from "../habits/types";
import type { Goal } from "../goals/types";
import { toView } from "../goals/view";
import type { ProgressInput } from "../progress/summary";
import { weekStats, type WeekStats } from "./stats";
import { weekRange } from "./week";

// Shared test data: one finished week (2026-03-02 to 03-08) with two habits, a goal and some tasks.

export const SECRET_HABIT = "Secret Habit Name";
export const OTHER_HABIT = "Other Habit Name";
export const SECRET_NOTE = "secret check-in note";
export const GOAL_TITLE = "Read 4 chapters of the networking book";

const habit = (id: string, name: string, sortOrder: number): Habit => ({
  id,
  key: null,
  name,
  type: "check",
  target: {},
  minimum: null,
  isCore: true,
  sortOrder,
  archived: false,
});

let n = 0;
const log = (habitId: string, day: string): HabitLog => ({ id: `l${n++}`, habitId, day, value: 1, data: null, source: "manual" });

export const DAYS = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08"];

export function progressInput(over: Partial<ProgressInput> = {}): ProgressInput {
  return {
    checkIns: [
      { day: "2026-03-02", mood: 4, energy: 3, note: SECRET_NOTE },
      { day: "2026-03-03", mood: 3, energy: 3, note: null },
    ],
    tasks: [
      { day: "2026-03-02", planned: 3, done: 3 },
      { day: "2026-03-03", planned: 4, done: 1 },
    ],
    minimumDays: [],
    habits: [habit("a", SECRET_HABIT, 0), habit("b", OTHER_HABIT, 1)],
    // Secret Habit: all 7 days. Other Habit: 2 of 7.
    logs: [...DAYS.map((d) => log("a", d)), log("b", "2026-03-02"), log("b", "2026-03-03")],
    focus: [{ day: "2026-03-02", minutes: 90 }],
    xp: [{ day: "2026-03-02", amount: 40 }],
    firstActivity: "2026-02-20",
    ...over,
  };
}

export const goal: Goal = {
  id: "g1",
  level: "monthly",
  parentId: null,
  title: GOAL_TITLE,
  metricUnit: "chapters",
  targetValue: 4,
  startValue: 0,
  deadline: "2026-03-31",
  why: "my private reason",
  effortHoursPerWeek: 2,
  important: true,
  urgentOverride: null,
  status: "active",
  createdDay: "2026-03-01",
  achievedAt: null,
  sortOrder: 0,
  current: 1,
};

export function stats(over: Partial<ProgressInput> = {}, goals = [toView(goal, "2026-03-08")], today = "2026-03-08"): WeekStats {
  return weekStats(
    { progress: progressInput(over), goals, goalGain: { g1: 1 }, tz: "UTC" },
    weekRange("2026-03-04", today),
    today,
  );
}
