import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetMessage, budgetProgress } from "./budgets";

const fmt = (n: number) => `Rp ${n}`;

test("under 80% is ok", () => {
  const p = budgetProgress(300_000, 1_000_000);
  assert.equal(p.status, "ok");
  assert.equal(p.percent, 30);
  assert.equal(p.remaining, 700_000);
});

test("80% up to the limit is near", () => {
  assert.equal(budgetProgress(800_000, 1_000_000).status, "near");
  assert.equal(budgetProgress(1_000_000, 1_000_000).status, "near");
});

test("only above the limit is over", () => {
  const p = budgetProgress(1_050_000, 1_000_000);
  assert.equal(p.status, "over");
  assert.equal(p.remaining, -50_000);
  assert.equal(p.percent, 105);
});

test("nothing spent", () => {
  assert.equal(budgetProgress(0, 500_000).status, "ok");
});

test("messages are calm", () => {
  assert.equal(budgetMessage(budgetProgress(100, 1000), fmt), "Rp 900 left");
  assert.equal(budgetMessage(budgetProgress(900, 1000), fmt), "Rp 100 left, almost there");
  assert.equal(budgetMessage(budgetProgress(1200, 1000), fmt), "Rp 200 over");
});
