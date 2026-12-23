import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInStats } from "./streak";

const today = "2026-03-10";

test("no check-ins means no streak", () => {
  assert.deepEqual(checkInStats([], today), { current: 0, longest: 0, total: 0 });
});

test("a run that includes today", () => {
  const s = checkInStats(["2026-03-08", "2026-03-09", "2026-03-10"], today);
  assert.deepEqual(s, { current: 3, longest: 3, total: 3 });
});

test("today not checked in yet does not break yesterday's streak", () => {
  const s = checkInStats(["2026-03-07", "2026-03-08", "2026-03-09"], today);
  assert.equal(s.current, 3);
});

test("one missed day is forgiven and not counted", () => {
  const s = checkInStats(["2026-03-06", "2026-03-07", "2026-03-09", "2026-03-10"], today);
  assert.equal(s.current, 4);
});

test("two missed days in a row end the streak", () => {
  const s = checkInStats(["2026-03-05", "2026-03-06", "2026-03-09", "2026-03-10"], today);
  assert.equal(s.current, 2);
  assert.equal(s.longest, 2);
  assert.equal(s.total, 4);
});

test("the longest streak can be an older one", () => {
  const days = ["2026-02-01", "2026-02-02", "2026-02-03", "2026-02-04", "2026-03-10"];
  const s = checkInStats(days, today);
  assert.equal(s.current, 1);
  assert.equal(s.longest, 4);
});

test("days in the future are ignored", () => {
  assert.equal(checkInStats(["2026-03-11"], today).total, 0);
});
