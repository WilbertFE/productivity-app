import type { TimerConfig } from "../validation/settings";
import type { FocusMethod } from "./method";

const MIN = 60_000;

/**
 * Pomodoro: focus, short break, and a long break after every `rounds`-th focus
 * block. All lengths come from the user's settings (defaults 25 / 5 / 15, 4 rounds).
 */
export const pomodoro: FocusMethod<TimerConfig> = {
  id: "pomodoro",
  label: "Pomodoro",
  firstPhase: "focus",
  isFocusPhase: (phase) => phase === "focus",
  phaseLengthMs(config, phase) {
    if (phase === "focus") return config.focusMin * MIN;
    if (phase === "long_break") return config.longBreakMin * MIN;
    return config.breakMin * MIN;
  },
  next(config, phase, round) {
    if (phase === "focus") {
      return { phase: round % config.rounds === 0 ? "long_break" : "break", round };
    }
    return { phase: "focus", round: round + 1 };
  },
};

/** Round shown to the person: 1 to `rounds`, then starting over after a long break. */
export function roundInCycle(config: TimerConfig, round: number): number {
  return ((round - 1) % config.rounds) + 1;
}

export const PHASE_LABELS: Record<string, string> = {
  focus: "Focus",
  break: "Short break",
  long_break: "Long break",
};
