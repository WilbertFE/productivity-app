import { test } from "node:test";
import assert from "node:assert/strict";
import { forgivingStreak } from "./streak";

const T = true;
const F = false;

test("an unbroken run counts every unit", () => {
  assert.equal(forgivingStreak([T, T, T, T]), 4);
});

test("today not done yet never counts against the streak", () => {
  assert.equal(forgivingStreak([F, T, T, T]), 3);
});

test("one missed day is forgiven and not counted", () => {
  assert.equal(forgivingStreak([T, F, T, T]), 3);
  assert.equal(forgivingStreak([F, F, T, T]), 2);
});

test("two missed days in a row end the streak", () => {
  assert.equal(forgivingStreak([T, F, F, T, T, T]), 1);
  assert.equal(forgivingStreak([F, F, F, T, T]), 0);
});

test("a forgiven miss resets after the next hit", () => {
  assert.equal(forgivingStreak([T, F, T, F, T, F, F, T]), 3);
});

test("empty history is zero", () => {
  assert.equal(forgivingStreak([]), 0);
  assert.equal(forgivingStreak([F, F, F]), 0);
});

import { longestForgivingStreak } from "./streak";

test("longest streak finds an older, longer run", () => {
  // newest first: 1 today, a gap of two, then 4 in a row
  assert.equal(longestForgivingStreak([T, F, F, T, T, T, T]), 4);
});

test("longest streak forgives one miss and does not count it", () => {
  assert.equal(longestForgivingStreak([T, T, F, T, T]), 4);
});
