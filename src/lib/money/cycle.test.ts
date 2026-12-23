import { test } from "node:test";
import assert from "node:assert/strict";
import { billDueDate, cycleFor, daysLeft, dueDateIn, previousCycle, recentCycles } from "./cycle";

test("with start day 1 the cycle is the calendar month", () => {
  assert.deepEqual(cycleFor("2026-03-10", 1), { start: "2026-03-01", end: "2026-03-31", days: 31 });
  assert.deepEqual(cycleFor("2026-02-28", 1), { start: "2026-02-01", end: "2026-02-28", days: 28 });
});

test("a cycle that starts on the 5th runs to the 4th of the next month", () => {
  assert.deepEqual(cycleFor("2026-03-10", 5), { start: "2026-03-05", end: "2026-04-04", days: 31 });
  // Before the start day we are still in the previous cycle.
  assert.deepEqual(cycleFor("2026-03-04", 5), { start: "2026-02-05", end: "2026-03-04", days: 28 });
});

test("the start day itself belongs to the new cycle", () => {
  assert.equal(cycleFor("2026-03-05", 5).start, "2026-03-05");
});

test("cycles roll over the new year", () => {
  assert.deepEqual(cycleFor("2026-01-02", 15), { start: "2025-12-15", end: "2026-01-14", days: 31 });
  assert.deepEqual(cycleFor("2025-12-20", 15), { start: "2025-12-15", end: "2026-01-14", days: 31 });
});

test("leap year February", () => {
  assert.equal(cycleFor("2028-02-10", 1).days, 29);
});

test("previous and recent cycles", () => {
  const c = cycleFor("2026-03-10", 5);
  assert.deepEqual(previousCycle(c, 5), { start: "2026-02-05", end: "2026-03-04", days: 28 });
  const three = recentCycles("2026-03-10", 5, 3);
  assert.deepEqual(three.map((x) => x.start), ["2026-01-05", "2026-02-05", "2026-03-05"]);
});

test("days left counts today and is never zero", () => {
  const c = cycleFor("2026-03-10", 1);
  assert.equal(daysLeft(c, "2026-03-10"), 22);
  assert.equal(daysLeft(c, "2026-03-31"), 1);
  assert.equal(daysLeft(c, "2026-04-02"), 1);
});

test("a due day past the end of a short month falls on its last day", () => {
  assert.equal(dueDateIn(2026, 2, 31), "2026-02-28");
  assert.equal(dueDateIn(2026, 4, 31), "2026-04-30");
  assert.equal(dueDateIn(2026, 3, 10), "2026-03-10");
});

test("a bill is due on its day within the cycle, even when the cycle starts mid-month", () => {
  const cycle = cycleFor("2026-03-10", 5); // 5 Mar to 4 Apr
  assert.equal(billDueDate(cycle, 10), "2026-03-10");
  assert.equal(billDueDate(cycle, 2), "2026-04-02");
  assert.equal(billDueDate(cycle, 5), "2026-03-05");
});
