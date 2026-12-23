import { test } from "node:test";
import assert from "node:assert/strict";
import type { Habit, HabitLog } from "../habits/types";
import { buildDayStats, changeOf, habitGrid, habitRows, totalsOf, weeklyBuckets, type ProgressInput } from "./summary";

const check: Habit = { id: "h1", key: null, name: "Chess", type: "check", target: {}, minimum: null, isCore: true, sortOrder: 0, archived: false };
const study: Habit = {
  id: "h2",
  key: "study",
  name: "Study",
  type: "duration",
  target: { minutes: 60 },
  minimum: { minutes: 20 },
  isCore: true,
  sortOrder: 1,
  archived: false,
};

let n = 0;
const log = (habitId: string, day: string, value = 1): HabitLog => ({ id: `l${n++}`, habitId, day, value, data: null, source: "manual" });

const base = (over: Partial<ProgressInput> = {}): ProgressInput => ({
  checkIns: [],
  tasks: [],
  minimumDays: [],
  habits: [check, study],
  logs: [],
  focus: [],
  xp: [],
  firstActivity: "2026-03-01",
  ...over,
});

test("one stat per day, and days before the first activity are not tracked", () => {
  const days = buildDayStats(base({ firstActivity: "2026-03-03" }), "2026-03-01", "2026-03-05");
  assert.equal(days.length, 5);
  assert.deepEqual(days.map((d) => d.tracked), [false, false, true, true, true]);
  assert.equal(days[0].habitsDue, 0);
  assert.equal(days[2].habitsDue, 2);
});

test("habit completion counts what was met, per day", () => {
  const input = base({ logs: [log("h1", "2026-03-02"), log("h2", "2026-03-02", 60), log("h2", "2026-03-03", 30)] });
  const [, d2, d3] = buildDayStats(input, "2026-03-01", "2026-03-03");
  assert.deepEqual([d2.habitsDue, d2.habitsDone], [2, 2]);
  assert.deepEqual([d3.habitsDue, d3.habitsDone], [2, 0]);
});

test("a minimum day is judged against the small version of core habits", () => {
  const input = base({ logs: [log("h1", "2026-03-02"), log("h2", "2026-03-02", 25)], minimumDays: ["2026-03-02"] });
  const [, d2] = buildDayStats(input, "2026-03-01", "2026-03-02");
  assert.deepEqual([d2.habitsDue, d2.habitsDone], [2, 2]);
});

test("totals add up tasks, check-ins, focus time and XP", () => {
  const input = base({
    checkIns: [
      { day: "2026-03-01", mood: 4, energy: 2, note: null },
      { day: "2026-03-02", mood: 2, energy: null, note: "ok" },
    ],
    tasks: [
      { day: "2026-03-01", planned: 3, done: 2 },
      { day: "2026-03-02", planned: 2, done: 2 },
    ],
    focus: [{ day: "2026-03-02", minutes: 50 }],
    xp: [
      { day: "2026-03-01", amount: 10 },
      { day: "2026-03-01", amount: 5 },
    ],
  });
  const t = totalsOf(buildDayStats(input, "2026-03-01", "2026-03-03"));
  assert.equal(t.checkInDays, 2);
  assert.deepEqual([t.tasksPlanned, t.tasksDone], [5, 4]);
  assert.equal(t.focusMin, 50);
  assert.equal(t.xp, 15);
  assert.equal(t.avgMood, 3);
  assert.equal(t.avgEnergy, 2);
});

test("with no habits due the rate is null, not zero", () => {
  const t = totalsOf(buildDayStats(base({ habits: [] }), "2026-03-01", "2026-03-02"));
  assert.equal(t.habitRate, null);
});

test("weekly buckets start on Monday", () => {
  const days = buildDayStats(base(), "2026-03-01", "2026-03-10"); // Sun 1st to Tue 10th
  const weeks = weeklyBuckets(days);
  assert.deepEqual(weeks.map((w) => [w.start, w.days]), [
    ["2026-02-23", 1],
    ["2026-03-02", 7],
    ["2026-03-09", 2],
  ]);
});

test("per-habit rows give a rate, a streak and a best streak", () => {
  const input = base({ logs: [log("h1", "2026-03-01"), log("h1", "2026-03-02"), log("h1", "2026-03-03"), log("h1", "2026-03-05")] });
  const rows = habitRows(input, "2026-03-01", "2026-03-05");
  const chess = rows.find((r) => r.habitId === "h1")!;
  assert.deepEqual([chess.done, chess.of], [4, 5]);
  assert.equal(chess.rate, 0.8);
  assert.equal(chess.streak.count, 4); // the missed 4th is forgiven
  assert.equal(chess.best, 4);
});

test("changes: counts as a difference, rates as percentage points", () => {
  assert.deepEqual(changeOf(7, 4, "count"), { diff: 3, kind: "count" });
  assert.deepEqual(changeOf(0.75, 0.5, "points"), { diff: 25, kind: "points" });
  assert.equal(changeOf(3, null, "count"), null);
});

test("the habit grid marks done, partial, none and off for each day", () => {
  const input = base({
    firstActivity: "2026-03-02",
    logs: [log("h1", "2026-03-02"), log("h2", "2026-03-02", 60), log("h2", "2026-03-03", 30)],
  });
  const grid = habitGrid(input, "2026-03-01", "2026-03-04");
  assert.equal(grid.days.length, 4);
  const [chess, study] = grid.rows;
  assert.deepEqual(chess.cells, ["off", "done", "none", "none"]);
  assert.deepEqual(study.cells, ["off", "done", "partial", "none"]);
});

test("the grid judges core habits by their minimum on a minimum day, and skips the rest", () => {
  const easy: Habit = { ...check, id: "h3", name: "Gym-ish", isCore: false };
  const input = base({ habits: [study, easy], logs: [log("h2", "2026-03-02", 25)], minimumDays: ["2026-03-02"] });
  const [s, e] = habitGrid(input, "2026-03-02", "2026-03-02").rows;
  assert.deepEqual(s.cells, ["done"]);
  assert.deepEqual(e.cells, ["off"]);
});

test("weekly habits show the days they were logged, and the grid keeps only the latest days", () => {
  const gym: Habit = { id: "h4", key: null, name: "Gym", type: "weekly_count", target: { min: 3 }, minimum: null, isCore: false, sortOrder: 2, archived: false };
  const input = base({ habits: [gym], logs: [log("h4", "2026-03-03")] });
  assert.deepEqual(habitGrid(input, "2026-03-02", "2026-03-04").rows[0].cells, ["none", "done", "none"]);
  const long = habitGrid(input, "2025-01-01", "2026-03-04");
  assert.equal(long.days.length, 92);
  assert.equal(long.days[91], "2026-03-04");
});
