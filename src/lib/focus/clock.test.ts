import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_CLOCK, elapsed, formatClockTime, lap, parseClock, pause, remaining, start } from "./clock";

const T0 = 1_000_000;

test("paused time does not count, and time survives a reload", () => {
  let c = start(EMPTY_CLOCK, T0);
  c = pause(c, T0 + 10_000);
  assert.equal(elapsed(c, T0 + 60_000), 10_000);
  c = start(c, T0 + 60_000);
  const reloaded = parseClock(JSON.stringify(c));
  assert.equal(elapsed(reloaded, T0 + 65_000), 15_000);
});

test("a countdown never goes below zero", () => {
  const c = start({ ...EMPTY_CLOCK, targetMs: 60_000 }, T0);
  assert.equal(remaining(c, T0 + 20_000), 40_000);
  assert.equal(remaining(c, T0 + 999_000), 0);
});

test("laps are only taken while running", () => {
  const c = lap(start(EMPTY_CLOCK, T0), T0 + 3_000);
  assert.deepEqual(c.laps, [3_000]);
  assert.deepEqual(lap(pause(c, T0 + 4_000), T0 + 9_000).laps, [3_000]);
});

test("a broken saved value becomes a fresh clock", () => {
  assert.deepEqual(parseClock("not json"), EMPTY_CLOCK);
  assert.deepEqual(parseClock('{"savedMs":"x"}'), EMPTY_CLOCK);
});

test("formatting", () => {
  assert.equal(formatClockTime(309_400, true), "05:09.4");
  assert.equal(formatClockTime(3_729_000), "1:02:09");
});
