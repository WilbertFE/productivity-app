import { test } from "node:test";
import assert from "node:assert/strict";
import { daysBetween, isRange, rangeBounds } from "./ranges";

const today = "2026-03-10";

test("a week is the last 7 days including today, with the 7 before it for comparison", () => {
  const r = rangeBounds("week", today, null);
  assert.deepEqual([r.from, r.to, r.days], ["2026-03-04", "2026-03-10", 7]);
  assert.deepEqual(r.previous, { from: "2026-02-25", to: "2026-03-03" });
});

test("month and 3 months are 30 and 90 days", () => {
  assert.equal(rangeBounds("month", today, null).days, 30);
  assert.equal(rangeBounds("quarter", today, null).days, 90);
});

test("all time starts at the first activity and has nothing to compare with", () => {
  const r = rangeBounds("all", today, "2026-01-01");
  assert.equal(r.from, "2026-01-01");
  assert.equal(r.days, 69);
  assert.equal(r.previous, null);
});

test("all time with no activity is just today", () => {
  const r = rangeBounds("all", today, null);
  assert.deepEqual([r.from, r.days], [today, 1]);
});

test("daysBetween is inclusive and handles month ends", () => {
  assert.deepEqual(daysBetween("2026-02-27", "2026-03-02"), ["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
  assert.deepEqual(daysBetween("2026-03-02", "2026-03-01"), []);
});

test("isRange only accepts the four ranges", () => {
  assert.ok(isRange("week") && isRange("all"));
  assert.ok(!isRange("year") && !isRange(undefined));
});
