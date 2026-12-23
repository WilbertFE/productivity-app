import { test } from "node:test";
import assert from "node:assert/strict";
import { safeToSpend } from "./safe-to-spend";

test("spreads what is left after bills over the remaining days", () => {
  const r = safeToSpend({ balance: 1_500_000, unpaidBills: 500_000, daysLeft: 10, spentToday: 0 });
  assert.equal(r.pool, 1_000_000);
  assert.equal(r.perDay, 100_000);
  assert.equal(r.leftToday, 100_000);
  assert.equal(r.tight, false);
});

test("the allowance stays steady as you spend through the day", () => {
  const before = safeToSpend({ balance: 1_000_000, unpaidBills: 0, daysLeft: 10, spentToday: 0 });
  // 30k spent: the balance dropped by 30k, the allowance did not move.
  const after = safeToSpend({ balance: 970_000, unpaidBills: 0, daysLeft: 10, spentToday: 30_000 });
  assert.equal(before.perDay, after.perDay);
  assert.equal(after.leftToday, 70_000);
});

test("rounds down to whole rupiah", () => {
  assert.equal(safeToSpend({ balance: 100, unpaidBills: 0, daysLeft: 3, spentToday: 0 }).perDay, 33);
});

test("spending more than the allowance shows a negative amount left today, not an error", () => {
  const r = safeToSpend({ balance: 900_000, unpaidBills: 0, daysLeft: 10, spentToday: 150_000 });
  assert.equal(r.perDay, 105_000);
  assert.equal(r.leftToday, -45_000);
  assert.equal(r.tight, false);
});

test("bills bigger than your money: tight, with an allowance of zero", () => {
  const r = safeToSpend({ balance: 200_000, unpaidBills: 700_000, daysLeft: 5, spentToday: 0 });
  assert.equal(r.tight, true);
  assert.equal(r.perDay, 0);
  assert.equal(r.shortBy, 500_000);
});

test("the last day of the cycle gives you everything that is free", () => {
  assert.equal(safeToSpend({ balance: 80_000, unpaidBills: 0, daysLeft: 1, spentToday: 0 }).perDay, 80_000);
});

test("days left below 1 is treated as 1", () => {
  assert.equal(safeToSpend({ balance: 50_000, unpaidBills: 0, daysLeft: 0, spentToday: 0 }).perDay, 50_000);
});
