import { test } from "node:test";
import assert from "node:assert/strict";
import { cycleFor } from "./cycle";
import { cyclesFor, dailySpend, spendByCategory, totalsPerCycle, type DayAmount } from "./report";

test("ranges pick the right cycles", () => {
  assert.deepEqual(cyclesFor("cycle", "2026-03-10", 1, null).map((c) => c.start), ["2026-03-01"]);
  assert.deepEqual(cyclesFor("last", "2026-03-10", 1, null).map((c) => c.start), ["2026-02-01"]);
  assert.deepEqual(cyclesFor("three", "2026-03-10", 1, null).map((c) => c.start), ["2026-01-01", "2026-02-01", "2026-03-01"]);
});

test("all time starts at the cycle of the first entry", () => {
  const c = cyclesFor("all", "2026-03-10", 5, "2025-12-20");
  assert.deepEqual(c.map((x) => x.start), ["2025-12-05", "2026-01-05", "2026-02-05", "2026-03-05"]);
});

test("all time with no entries is just this cycle", () => {
  assert.equal(cyclesFor("all", "2026-03-10", 1, null).length, 1);
});

test("all time is capped", () => {
  assert.equal(cyclesFor("all", "2026-03-10", 1, "2010-01-01").length, 24);
});

const rows: DayAmount[] = [
  { day: "2026-02-10", kind: "expense", categoryId: "food", amount: 50_000 },
  { day: "2026-02-20", kind: "income", categoryId: null, amount: 2_000_000 },
  { day: "2026-03-02", kind: "expense", categoryId: "food", amount: 30_000 },
  { day: "2026-03-02", kind: "expense", categoryId: "fun", amount: 20_000 },
  { day: "2026-03-03", kind: "saving", categoryId: null, amount: 100_000 },
];

test("totals fold into their cycle", () => {
  const cycles = [cycleFor("2026-02-10", 1), cycleFor("2026-03-10", 1)];
  const t = totalsPerCycle(rows, cycles);
  assert.deepEqual(t[0], { start: "2026-02-01", end: "2026-02-28", income: 2_000_000, expense: 50_000, saving: 0 });
  assert.deepEqual(t[1], { start: "2026-03-01", end: "2026-03-31", income: 0, expense: 50_000, saving: 100_000 });
});

test("entries outside every cycle are ignored", () => {
  assert.equal(totalsPerCycle(rows, [cycleFor("2026-03-10", 1)])[0].expense, 50_000);
});

test("categories are ranked with their share", () => {
  const s = spendByCategory(rows);
  assert.deepEqual(s.map((x) => [x.categoryId, x.spent, x.percent]), [
    ["food", 80_000, 80],
    ["fun", 20_000, 20],
  ]);
});

test("daily spend has every day, and the future is null", () => {
  const cycle = cycleFor("2026-03-10", 1);
  const d = dailySpend(rows, cycle, "2026-03-03");
  assert.equal(d.length, 31);
  assert.equal(d[1].spent, 50_000);
  assert.equal(d[0].spent, 0);
  assert.equal(d[3].spent, null);
});
