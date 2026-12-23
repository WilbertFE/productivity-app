import { test } from "node:test";
import assert from "node:assert/strict";
import { goalCreateSchema, goalPatchSchema, goalProgressInputSchema } from "./goals";

const base = {
  level: "monthly",
  title: "Finish 3 chapters of the OS textbook",
  metricUnit: "chapters",
  targetValue: 3,
  deadline: "2026-03-31",
};

test("a monthly goal parses, with defaults", () => {
  const r = goalCreateSchema.safeParse(base);
  assert.equal(r.success, true);
  if (r.success) assert.deepEqual([r.data.startValue, r.data.important], [0, true]);
});

test("a weekly goal needs a parent and a monthly goal must not have one", () => {
  const parent = "0b1f3b1e-2d6c-4f65-9a52-3d5c1f8e7a10";
  assert.equal(goalCreateSchema.safeParse({ ...base, level: "weekly" }).success, false);
  assert.equal(goalCreateSchema.safeParse({ ...base, level: "weekly", parentId: parent }).success, true);
  assert.equal(goalCreateSchema.safeParse({ ...base, parentId: parent }).success, false);
});

test("bad shapes are rejected", () => {
  assert.equal(goalCreateSchema.safeParse({ ...base, deadline: "2026-02-31" }).success, false);
  assert.equal(goalCreateSchema.safeParse({ ...base, title: "x".repeat(121) }).success, false);
  assert.equal(goalCreateSchema.safeParse({ ...base, targetValue: Number.NaN }).success, false);
  assert.equal(goalCreateSchema.safeParse({ ...base, level: "yearly" }).success, false);
});

test("a patch needs at least one change and a valid status", () => {
  assert.equal(goalPatchSchema.safeParse({}).success, false);
  assert.equal(goalPatchSchema.safeParse({ status: "dropped" }).success, true);
  assert.equal(goalPatchSchema.safeParse({ status: "failed" }).success, false);
});

test("progress can be negative to fix a mistake, but never zero", () => {
  assert.equal(goalProgressInputSchema.safeParse({ amount: 2 }).success, true);
  assert.equal(goalProgressInputSchema.safeParse({ amount: -1 }).success, true);
  assert.equal(goalProgressInputSchema.safeParse({ amount: 0 }).success, false);
});
