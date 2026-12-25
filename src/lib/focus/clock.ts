// The plain timer and the stopwatch. Like the focus timer, time is worked out
// from timestamps, never counted in ticks, so a reload cannot make it drift.
// It is kept only on this device and never counts towards anything.

export interface Clock {
  /** ms since epoch while running, otherwise null */
  startedAt: number | null;
  /** time collected before the last start */
  savedMs: number;
  /** stopwatch: elapsed time at each lap */
  laps: number[];
  /** countdown: its full length */
  targetMs: number | null;
}

export const EMPTY_CLOCK: Clock = { startedAt: null, savedMs: 0, laps: [], targetMs: null };
export const MAX_COUNTDOWN_MIN = 600;

export function elapsed(clock: Clock, now: number): number {
  return clock.savedMs + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt));
}

export function remaining(clock: Clock, now: number): number {
  return Math.max(0, (clock.targetMs ?? 0) - elapsed(clock, now));
}

export function start(clock: Clock, now: number): Clock {
  return clock.startedAt === null ? { ...clock, startedAt: now } : clock;
}

export function pause(clock: Clock, now: number): Clock {
  return clock.startedAt === null ? clock : { ...clock, startedAt: null, savedMs: elapsed(clock, now) };
}

export function lap(clock: Clock, now: number): Clock {
  return clock.startedAt === null ? clock : { ...clock, laps: [...clock.laps, elapsed(clock, now)] };
}

/** Reads a saved clock; anything unreadable is a fresh one. */
export function parseClock(raw: string | null): Clock {
  if (!raw) return EMPTY_CLOCK;
  try {
    const v = JSON.parse(raw) as Partial<Clock>;
    const num = (n: unknown) => typeof n === "number" && Number.isFinite(n);
    if (!num(v.savedMs) || !Array.isArray(v.laps)) return EMPTY_CLOCK;
    return {
      startedAt: num(v.startedAt) ? (v.startedAt as number) : null,
      savedMs: v.savedMs as number,
      laps: v.laps.filter(num),
      targetMs: num(v.targetMs) ? (v.targetMs as number) : null,
    };
  } catch {
    return EMPTY_CLOCK;
  }
}

/** "05:09", "1:02:09", and with tenths "05:09.4". */
export function formatClockTime(ms: number, tenths = false): string {
  const whole = Math.floor(ms / 1000);
  const h = Math.floor(whole / 3600);
  const mmss = `${String(Math.floor(whole / 60) % 60).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
  const base = h > 0 ? `${h}:${mmss}` : mmss;
  return tenths ? `${base}.${Math.floor((ms % 1000) / 100)}` : base;
}
