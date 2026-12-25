import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TIMER } from "../validation/settings";
import { countsAsStudy, presetOf, sessionConfig } from "./presets";

test("a preset changes focus and break only", () => {
  const saved = { ...DEFAULT_TIMER, longBreakMin: 20, rounds: 3 };
  assert.deepEqual(sessionConfig(saved, "50-10"), { ...saved, focusMin: 50, breakMin: 10 });
  assert.deepEqual(sessionConfig(saved, "saved"), saved);
});

test("lengths are matched to their preset, otherwise they are custom", () => {
  assert.equal(presetOf(DEFAULT_TIMER), "25-5");
  assert.equal(presetOf({ focusMin: 50, breakMin: 10 }), "50-10");
  assert.equal(presetOf({ focusMin: 50, breakMin: 5 }), "saved");
});

test("only a session switched off is left out of study time", () => {
  assert.equal(countsAsStudy(DEFAULT_TIMER), true);
  assert.equal(countsAsStudy(sessionConfig(DEFAULT_TIMER, "25-5", true)), true);
  assert.equal(countsAsStudy(sessionConfig(DEFAULT_TIMER, "25-5", false)), false);
});
