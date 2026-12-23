/**
 * A study method decides which phases a session has, how long each lasts and
 * what comes next. The timer itself (src/lib/focus/session.ts) knows nothing
 * about Pomodoro, so another method can be added by implementing this.
 */
export interface FocusMethod<Config = unknown> {
  id: string;
  label: string;
  /** Phase a new session starts in. */
  firstPhase: string;
  /** Does time in this phase count as study time? */
  isFocusPhase(phase: string): boolean;
  phaseLengthMs(config: Config, phase: string): number;
  /** The phase after `phase`, and the round number it belongs to. */
  next(config: Config, phase: string, round: number): { phase: string; round: number };
}
