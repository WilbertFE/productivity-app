import { test } from "node:test";
import assert from "node:assert/strict";
import { isUrgent, quadrant, sortGoals, urgencyNote } from "./matrix";

const today = "2026-03-10";
const g = (deadline: string, important = true, urgentOverride: boolean | null = null) => ({ deadline, important, urgentOverride });

test("urgent means the deadline is 7 days away or less", () => {
  assert.equal(isUrgent(g("2026-03-17"), today), true); // exactly 7 days
  assert.equal(isUrgent(g("2026-03-18"), today), false);
  assert.equal(isUrgent(g("2026-03-01"), today), true); // already past
});

test("the override wins over the deadline, both ways", () => {
  assert.equal(isUrgent(g("2026-03-12", true, false), today), false);
  assert.equal(isUrgent(g("2026-04-30", true, true), today), true);
});

test("the four quadrants", () => {
  assert.equal(quadrant(g("2026-03-12", true), today), "do");
  assert.equal(quadrant(g("2026-03-30", true), today), "schedule");
  assert.equal(quadrant(g("2026-03-12", false), today), "limit");
  assert.equal(quadrant(g("2026-03-30", false), today), "drop");
});

test("a goal moves into Do now as its deadline gets close", () => {
  assert.equal(quadrant(g("2026-03-13", true), "2026-03-01"), "schedule");
  assert.equal(quadrant(g("2026-03-13", true), "2026-03-10"), "do");
});

test("sorted by quadrant, then deadline, then the most work still needed", () => {
  const goals = [
    { id: "drop", ...g("2026-03-30", false), remainingPerDay: 1 },
    { id: "schedule-late", ...g("2026-03-31", true), remainingPerDay: 1 },
    { id: "do-b", ...g("2026-03-12", true), remainingPerDay: 1 },
    { id: "do-a", ...g("2026-03-12", true), remainingPerDay: 5 },
    { id: "schedule-early", ...g("2026-03-25", true), remainingPerDay: 1 },
    { id: "limit", ...g("2026-03-11", false), remainingPerDay: 1 },
  ];
  assert.deepEqual(sortGoals(goals, today).map((x) => x.id), ["do-a", "do-b", "schedule-early", "schedule-late", "limit", "drop"]);
});

test("the urgency note says why", () => {
  assert.equal(urgencyNote(g("2026-03-13"), today), "Urgent: due in 3 days");
  assert.equal(urgencyNote(g("2026-03-30"), today), "Not urgent: due in 20 days");
  assert.equal(urgencyNote(g("2026-03-30", true, true), today), "Marked urgent by you");
});
