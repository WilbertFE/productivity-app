import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateHabit, habitCountsToday, habitStreak, sleepChecks } from "./evaluate";
import type { Habit, HabitLog, HabitType } from "./types";

const DAY = "2026-02-11"; // a Wednesday

let n = 0;
function habit(type: HabitType, target: Record<string, unknown>, over: Partial<Habit> = {}): Habit {
  return { id: `h${n++}`, key: null, name: type, type, target, minimum: null, isCore: false, sortOrder: 0, archived: false, ...over };
}
function log(h: Habit, day: string, value = 1, data: HabitLog["data"] = null): HabitLog {
  return { id: `l${n++}`, habitId: h.id, day, value, data, source: "manual" };
}

test("check: met once logged", () => {
  const h = habit("check", {});
  assert.equal(evaluateHabit(h, [], DAY).met, false);
  const s = evaluateHabit(h, [log(h, DAY)], DAY);
  assert.equal(s.met, true);
  assert.equal(s.earnsXp, true);
});

test("quantity: sums the day's logs against the target", () => {
  const h = habit("quantity", { amount: 2000, unit: "ml" });
  const logs = [log(h, DAY, 500), log(h, DAY, 1000), log(h, "2026-02-10", 5000)];
  const s = evaluateHabit(h, logs, DAY);
  assert.equal(s.met, false);
  assert.equal(s.label, "1500 / 2000 ml");
  assert.equal(s.progress, 0.75);
  assert.equal(evaluateHabit(h, [...logs, log(h, DAY, 500)], DAY).met, true);
});

test("duration: minimum day judges core habits by their smaller version", () => {
  const h = habit("duration", { minutes: 120 }, { isCore: true, minimum: { minutes: 30 } });
  const logs = [log(h, DAY, 40)];
  const normal = evaluateHabit(h, logs, DAY);
  assert.equal(normal.met, false);
  assert.equal(normal.metMinimum, true);
  const minimum = evaluateHabit(h, logs, DAY, { minimumDay: true });
  assert.equal(minimum.met, true);
  assert.equal(minimum.metFull, false);
  assert.equal(minimum.usedMinimum, true);
});

test("minimum day ignores the minimum for non-core habits", () => {
  const h = habit("duration", { minutes: 60 }, { isCore: false, minimum: { minutes: 10 } });
  assert.equal(evaluateHabit(h, [log(h, DAY, 20)], DAY, { minimumDay: true }).met, false);
});

test("weekly_count: counts distinct days this week (Mon-Sun)", () => {
  const h = habit("weekly_count", { min: 3, max: 4 });
  // week of 2026-02-09 .. 2026-02-15; 2026-02-08 is the previous Sunday
  const logs = [log(h, "2026-02-08"), log(h, "2026-02-09"), log(h, "2026-02-09"), log(h, "2026-02-10")];
  assert.equal(evaluateHabit(h, logs, DAY).met, false);
  assert.match(evaluateHabit(h, logs, DAY).label, /^2 of 3 this week/);
  assert.equal(evaluateHabit(h, [...logs, log(h, DAY)], DAY).met, true);
});

test("interval: on track while the last log is within N days", () => {
  const h = habit("interval", { everyDays: 3 });
  assert.equal(evaluateHabit(h, [], DAY).met, false);
  assert.equal(evaluateHabit(h, [log(h, "2026-02-08")], DAY).met, true); // 3 days ago
  assert.equal(evaluateHabit(h, [log(h, "2026-02-07")], DAY).met, false); // 4 days ago
  assert.equal(evaluateHabit(h, [log(h, "2026-02-09")], DAY).earnsXp, false); // on track but nothing logged today
});

test("sleep: one log gives three results", () => {
  const target = { bedBy: "22:00", wakeBy: "06:00", minHours: 7 };
  assert.deepEqual(sleepChecks(target, { bedTime: "21:30", wakeTime: "05:45" }), {
    hours: 8.3,
    inBedByTarget: true,
    upByTarget: true,
    enoughHours: true,
    passed: 3,
  });
  const late = sleepChecks(target, { bedTime: "00:30", wakeTime: "07:00" });
  assert.equal(late?.hours, 6.5);
  assert.equal(late?.inBedByTarget, false);
  assert.equal(late?.upByTarget, false);
  assert.equal(late?.enoughHours, false);
  assert.equal(late?.passed, 0);
  assert.equal(sleepChecks(target, null), null);
});

test("sleep: status passes only when all three targets pass", () => {
  const h = habit("sleep", { bedBy: "22:00", wakeBy: "06:00", minHours: 7 });
  const good = evaluateHabit(h, [log(h, DAY, 8, { bedTime: "22:00", wakeTime: "06:00" })], DAY);
  assert.equal(good.met, true);
  const partial = evaluateHabit(h, [log(h, DAY, 8, { bedTime: "23:00", wakeTime: "06:00" })], DAY);
  assert.equal(partial.met, false);
  assert.equal(partial.sleep?.passed, 2);
});

test("limit: under the limit only counts once usage is logged", () => {
  const h = habit("limit", { maxMinutes: 60 });
  const none = evaluateHabit(h, [], DAY);
  assert.equal(none.met, true);
  assert.equal(none.done, false);
  assert.equal(none.counts, false);
  const some = evaluateHabit(h, [log(h, DAY, 20), log(h, DAY, 25)], DAY);
  assert.equal(some.done, true);
  assert.equal(some.counts, true);
  assert.equal(evaluateHabit(h, [log(h, DAY, 70)], DAY).met, false);
});

test("daily_ratio: today must be a yes; the share is reported", () => {
  const h = habit("daily_ratio", { minRatio: 0.8, windowDays: 30 });
  const logs = [log(h, "2026-02-08", 1), log(h, "2026-02-09", 1), log(h, "2026-02-10", 0), log(h, DAY, 1)];
  const s = evaluateHabit(h, logs, DAY);
  assert.equal(s.met, true);
  assert.match(s.detail ?? "", /^75% over 4 days/);
  assert.equal(evaluateHabit(h, [log(h, DAY, 0)], DAY).met, false);
});

test("habitCountsToday: daily types only, core only on a minimum day", () => {
  const core = habit("duration", { minutes: 30 }, { isCore: true });
  const other = habit("duration", { minutes: 30 });
  const weekly = habit("weekly_count", { min: 3 }, { isCore: true });
  assert.equal(habitCountsToday(core, false), true);
  assert.equal(habitCountsToday(other, false), true);
  assert.equal(habitCountsToday(other, true), false);
  assert.equal(habitCountsToday(core, true), true);
  assert.equal(habitCountsToday(weekly, false), false);
});

test("habitStreak: forgives one missed day, ends on two", () => {
  const h = habit("check", {});
  const days = (...offsets: number[]) =>
    offsets.map((o) => log(h, new Date(Date.parse(`${DAY}T00:00:00Z`) - o * 86_400_000).toISOString().slice(0, 10)));
  assert.equal(habitStreak(h, days(0, 1, 2, 3), DAY).count, 4);
  assert.equal(habitStreak(h, days(1, 2, 3), DAY).count, 3); // today not done yet
  assert.equal(habitStreak(h, days(0, 2, 3), DAY).count, 3); // one miss forgiven
  assert.equal(habitStreak(h, days(0, 3, 4), DAY).count, 1); // two misses end it
});

test("habitStreak: the minimum keeps a core habit's streak alive", () => {
  const h = habit("duration", { minutes: 120 }, { isCore: true, minimum: { minutes: 30 } });
  const logs = [log(h, DAY, 35), log(h, "2026-02-10", 35), log(h, "2026-02-09", 130)];
  assert.equal(habitStreak(h, logs, DAY).count, 3);
});

test("habitStreak: weekly habits count weeks", () => {
  const h = habit("weekly_count", { min: 2 });
  const logs = [
    log(h, "2026-02-09"), log(h, "2026-02-10"), // this week: 2
    log(h, "2026-02-02"), log(h, "2026-02-04"), // last week: 2
    log(h, "2026-01-26"), // two weeks ago: only 1 (forgiven)
    log(h, "2026-01-19"), log(h, "2026-01-20"), // three weeks ago: 2
  ];
  const s = habitStreak(h, logs, DAY);
  assert.deepEqual(s, { count: 3, unit: "week" });
});
