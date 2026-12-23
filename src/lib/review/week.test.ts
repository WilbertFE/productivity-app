import { test } from "node:test";
import assert from "node:assert/strict";
import { weekRange } from "./week";

// 2026-03-02 is a Monday.

test("a finished week covers Monday to Sunday and compares with the whole week before", () => {
  const r = weekRange("2026-03-04", "2026-03-20");
  assert.deepEqual([r.start, r.to, r.days, r.partial], ["2026-03-02", "2026-03-08", 7, false]);
  assert.deepEqual(r.previous, { from: "2026-02-23", to: "2026-03-01" });
  assert.equal(r.nextStart, "2026-03-09");
});

test("the current week stops at today and compares the same number of days", () => {
  const r = weekRange("2026-03-04", "2026-03-04");
  assert.deepEqual([r.start, r.to, r.days, r.partial], ["2026-03-02", "2026-03-04", 3, true]);
  assert.deepEqual(r.previous, { from: "2026-02-23", to: "2026-02-25" });
  assert.equal(r.nextStart, null);
});

test("a day in the future is treated as today", () => {
  assert.equal(weekRange("2026-04-01", "2026-03-04").start, "2026-03-02");
});

test("on a Sunday the week is complete; on a Monday it is one day long", () => {
  assert.equal(weekRange("2026-03-08", "2026-03-08").partial, false);
  const monday = weekRange("2026-03-09", "2026-03-09");
  assert.deepEqual([monday.days, monday.partial], [1, true]);
});
