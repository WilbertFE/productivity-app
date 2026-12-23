import { test } from "node:test";
import assert from "node:assert/strict";
import { pomodoro, roundInCycle } from "./pomodoro";
import {
  ADVANCE_TOLERANCE_MS,
  FocusError,
  creditMinutes,
  elapsedMs,
  isReady,
  remainingMs,
  transition,
  type SessionState,
} from "./session";

const MIN = 60_000;
const config = { method: "pomodoro" as const, focusMin: 25, breakMin: 5, longBreakMin: 15, rounds: 4 };
const T0 = Date.parse("2026-02-10T08:00:00Z");

const running = (over: Partial<SessionState> = {}): SessionState => ({
  phase: "focus",
  round: 1,
  phaseStartedAt: T0,
  pausedAt: null,
  pausedMs: 0,
  status: "running",
  ...over,
});

test("remaining time comes from timestamps, not ticks", () => {
  assert.equal(remainingMs(pomodoro, config, running(), T0), 25 * MIN);
  assert.equal(remainingMs(pomodoro, config, running(), T0 + 10 * MIN), 15 * MIN);
  // a phone locked for an hour: finished, never negative
  assert.equal(remainingMs(pomodoro, config, running(), T0 + 60 * MIN), 0);
});

test("paused time does not count", () => {
  const paused = transition(pomodoro, config, running(), "pause", T0 + 10 * MIN).state;
  assert.equal(remainingMs(pomodoro, config, paused, T0 + 40 * MIN), 15 * MIN); // frozen while paused
  const resumed = transition(pomodoro, config, paused, "resume", T0 + 40 * MIN).state;
  assert.equal(resumed.pausedMs, 30 * MIN);
  assert.equal(remainingMs(pomodoro, config, resumed, T0 + 45 * MIN), 10 * MIN);
});

test("a finished focus block credits its full length and waits for the break", () => {
  const result = transition(pomodoro, config, running(), "advance", T0 + 25 * MIN);
  assert.equal(result.completed, true);
  assert.equal(result.focusMs, 25 * MIN);
  assert.equal(result.state.phase, "break");
  assert.equal(result.state.round, 1);
  assert.equal(isReady(result.state, T0 + 25 * MIN), true);
  assert.equal(result.state.status, "paused");
});

test("the next phase only starts when the person starts it", () => {
  const ready = transition(pomodoro, config, running(), "advance", T0 + 25 * MIN).state;
  // away for 20 minutes: nothing elapses, no focus time is invented
  assert.equal(elapsedMs(ready, T0 + 45 * MIN), 0);
  const started = transition(pomodoro, config, ready, "resume", T0 + 45 * MIN).state;
  assert.equal(remainingMs(pomodoro, config, started, T0 + 45 * MIN), 5 * MIN);
  assert.equal(remainingMs(pomodoro, config, started, T0 + 47 * MIN), 3 * MIN);
});

test("advance is refused before the block ends (beyond the clock tolerance)", () => {
  assert.throws(() => transition(pomodoro, config, running(), "advance", T0 + 20 * MIN), FocusError);
  const almost = T0 + 25 * MIN - ADVANCE_TOLERANCE_MS;
  assert.doesNotThrow(() => transition(pomodoro, config, running(), "advance", almost));
});

test("a long break follows every fourth focus block, then the cycle restarts", () => {
  const fourth = running({ round: 4 });
  assert.equal(transition(pomodoro, config, fourth, "advance", T0 + 25 * MIN).state.phase, "long_break");
  const afterLong = transition(pomodoro, config, running({ phase: "long_break", round: 4 }), "advance", T0 + 15 * MIN).state;
  assert.equal(afterLong.phase, "focus");
  assert.equal(afterLong.round, 5);
  assert.equal(roundInCycle(config, 5), 1);
  assert.equal(roundInCycle(config, 4), 4);
});

test("skipping or stopping a focus block credits the time done so far", () => {
  const skipped = transition(pomodoro, config, running(), "skip", T0 + 12 * MIN + 30_000);
  assert.equal(skipped.completed, false);
  assert.equal(skipped.focusMs, 12 * MIN + 30_000);
  assert.equal(skipped.state.phase, "break");
  const stopped = transition(pomodoro, config, running(), "stop", T0 + 7 * MIN);
  assert.equal(stopped.state.status, "stopped");
  assert.equal(stopped.focusMs, 7 * MIN);
});

test("breaks never add study time", () => {
  const breakState = running({ phase: "break" });
  assert.equal(transition(pomodoro, config, breakState, "skip", T0 + 2 * MIN).focusMs, 0);
  assert.equal(transition(pomodoro, config, breakState, "stop", T0 + 2 * MIN).focusMs, 0);
});

test("credit is whole minutes, none under a minute", () => {
  assert.equal(creditMinutes(25 * MIN, true, 25 * MIN), 25);
  assert.equal(creditMinutes(12 * MIN + 30_000, false, 25 * MIN), 12);
  assert.equal(creditMinutes(40_000, false, 25 * MIN), 0);
});

test("a stopped session accepts nothing more", () => {
  const stopped = running({ status: "stopped" });
  assert.throws(() => transition(pomodoro, config, stopped, "resume", T0), FocusError);
});

test("custom lengths are used (growing focus blocks toward 50 minutes)", () => {
  const long = { ...config, focusMin: 50, breakMin: 10 };
  assert.equal(remainingMs(pomodoro, long, running(), T0), 50 * MIN);
  assert.equal(pomodoro.phaseLengthMs(long, "break"), 10 * MIN);
});
