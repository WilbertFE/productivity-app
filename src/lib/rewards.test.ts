import { test } from "node:test";
import assert from "node:assert/strict";
import { XP, XP_PER_LEVEL, levelFor } from "./rewards";

test("levels: 100 XP each, starting at level 1", () => {
  assert.deepEqual(levelFor(0), { level: 1, into: 0, size: XP_PER_LEVEL, toNext: 100 });
  assert.deepEqual(levelFor(99), { level: 1, into: 99, size: XP_PER_LEVEL, toNext: 1 });
  assert.deepEqual(levelFor(100), { level: 2, into: 0, size: XP_PER_LEVEL, toNext: 100 });
  assert.equal(levelFor(1234).level, 13);
});

test("bad input never gives a level below 1", () => {
  assert.equal(levelFor(-50).level, 1);
  assert.equal(levelFor(12.9).into, 12);
});

test("XP values are positive: nothing is ever taken away", () => {
  for (const amount of Object.values(XP)) assert.ok(amount > 0);
});

test("showing up earns a small, fixed reward", () => {
  assert.equal(XP.checkin, 5);
  assert.ok(XP.checkin < XP.habit);
});

test("priorities are worth more than ordinary tasks, and the minimum still earns something", () => {
  assert.ok(XP.priority > XP.task);
  assert.ok(XP.habitMinimum > 0 && XP.habitMinimum < XP.habit);
});

test("goal progress earns a little once a day, and reaching a goal earns a lot", () => {
  assert.equal(XP.goalProgress, 5);
  assert.ok(XP.goalAchieved > XP.priority);
});
