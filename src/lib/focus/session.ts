import type { FocusMethod } from "./method";

// The timer never counts ticks. The remaining time is always worked out from
// saved timestamps, so a refresh, a locked phone or a background tab cannot
// make it drift: remaining = length - (now - phaseStartedAt - pausedMs).

export interface SessionState {
  phase: string;
  round: number;
  /** ms since epoch */
  phaseStartedAt: number;
  /** ms since epoch, while paused */
  pausedAt: number | null;
  /** total paused time inside this phase */
  pausedMs: number;
  status: "running" | "paused" | "stopped";
}

export type FocusAction = "pause" | "resume" | "advance" | "skip" | "stop";

/** A phase that ends is allowed to be "advanced" up to this early (clock differences between devices). */
export const ADVANCE_TOLERANCE_MS = 2_000;

export class FocusError extends Error {}

export function elapsedMs(state: SessionState, now: number): number {
  const end = state.pausedAt ?? now;
  return Math.max(0, end - state.phaseStartedAt - state.pausedMs);
}

export function remainingMs<C>(method: FocusMethod<C>, config: C, state: SessionState, now: number): number {
  return Math.max(0, method.phaseLengthMs(config, state.phase) - elapsedMs(state, now));
}

/** A phase that is waiting for the person to start it (nothing elapsed, paused). */
export function isReady(state: SessionState, now: number): boolean {
  return state.status === "paused" && elapsedMs(state, now) === 0;
}

export interface Transition {
  state: SessionState;
  /** Focus time to add to the study habit, in ms. */
  focusMs: number;
  /** The focus phase ran its full length. */
  completed: boolean;
}

/** Moves to the next phase, ready and waiting: it starts when the person taps start. */
function toNextPhase<C>(method: FocusMethod<C>, config: C, state: SessionState, now: number): SessionState {
  const next = method.next(config, state.phase, state.round);
  return { phase: next.phase, round: next.round, phaseStartedAt: now, pausedAt: now, pausedMs: 0, status: "paused" };
}

export function transition<C>(
  method: FocusMethod<C>,
  config: C,
  state: SessionState,
  action: FocusAction,
  now: number,
): Transition {
  if (state.status === "stopped") throw new FocusError("This session has ended");
  const inFocus = method.isFocusPhase(state.phase);
  const left = remainingMs(method, config, state, now);

  switch (action) {
    case "pause":
      if (state.status !== "running") throw new FocusError("The timer is not running");
      if (left === 0) throw new FocusError("This block has already finished");
      return { state: { ...state, status: "paused", pausedAt: now }, focusMs: 0, completed: false };

    case "resume":
      if (state.status !== "paused" || state.pausedAt === null) throw new FocusError("The timer is not paused");
      return {
        state: { ...state, status: "running", pausedAt: null, pausedMs: state.pausedMs + (now - state.pausedAt) },
        focusMs: 0,
        completed: false,
      };

    case "advance":
      if (state.status !== "running" || left > ADVANCE_TOLERANCE_MS) throw new FocusError("This block has not finished yet");
      return {
        state: toNextPhase(method, config, state, now),
        focusMs: inFocus ? method.phaseLengthMs(config, state.phase) : 0,
        completed: inFocus,
      };

    case "skip":
      return {
        state: toNextPhase(method, config, state, now),
        focusMs: inFocus ? Math.min(elapsedMs(state, now), method.phaseLengthMs(config, state.phase)) : 0,
        completed: false,
      };

    case "stop":
      return {
        state: { ...state, status: "stopped", pausedAt: null },
        focusMs: inFocus ? Math.min(elapsedMs(state, now), method.phaseLengthMs(config, state.phase)) : 0,
        completed: false,
      };
  }
}

/** Partial credit counts whole minutes only, and nothing under one minute. */
export function creditMinutes(focusMs: number, completed: boolean, fullLengthMs: number): number {
  if (completed) return Math.round(fullLengthMs / 60_000);
  return Math.floor(focusMs / 60_000);
}
