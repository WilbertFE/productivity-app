import { test } from "node:test";
import assert from "node:assert/strict";
import { isReached, paceNote, progressFor } from "./progress";

const base = { startValue: 0, targetValue: 10, current: 0, createdDay: "2026-03-01", deadline: "2026-03-30" };

test("percent and what is left", () => {
  const p = progressFor({ ...base, current: 4 }, "2026-03-10");
  assert.equal(p.percent, 40);
  assert.equal(p.remaining, 6);
  assert.equal(p.reached, false);
});

test("on track when the share done keeps up with the time used", () => {
  // 10 of 30 days used (33%), 30% done: within the slack.
  assert.equal(progressFor({ ...base, current: 3 }, "2026-03-10").status, "on_track");
  // 20 of 30 days used (67%), 10% done: behind.
  assert.equal(progressFor({ ...base, current: 1 }, "2026-03-20").status, "behind");
});

test("the pace still needed", () => {
  const p = progressFor({ ...base, current: 4 }, "2026-03-23"); // 8 days left counting today, 6 to go
  assert.equal(p.daysLeft, 8);
  assert.equal(p.remainingPerDay, 0.75);
  assert.equal(p.remainingPerWeek, 5.3);
});

test("reached, for goals that go up and goals that go down", () => {
  assert.equal(isReached({ startValue: 0, targetValue: 10, current: 10 }), true);
  assert.equal(isReached({ startValue: 0, targetValue: 10, current: 9 }), false);
  assert.equal(isReached({ startValue: 80, targetValue: 75, current: 75 }), true);
  assert.equal(isReached({ startValue: 80, targetValue: 75, current: 78 }), false);
  assert.equal(progressFor({ ...base, current: 12 }, "2026-03-10").percent, 100);
  assert.equal(progressFor({ ...base, current: 12 }, "2026-03-10").status, "done");
});

test("past the deadline is its own calm state", () => {
  const p = progressFor({ ...base, current: 2 }, "2026-04-02");
  assert.equal(p.status, "past_due");
  assert.match(paceNote(p, "chapters"), /deadline has passed/);
  assert.doesNotMatch(paceNote(p, "chapters"), /fail/i);
});

test("a goal made today with nothing logged yet is on track", () => {
  assert.equal(progressFor({ ...base, createdDay: "2026-03-10" }, "2026-03-10").status, "on_track");
});
