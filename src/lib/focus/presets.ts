import type { TimerConfig } from "../validation/settings";

/** Ready-made focus / short break lengths offered on the Focus page. */
export const PRESETS = {
  "25-5": { focusMin: 25, breakMin: 5 },
  "50-10": { focusMin: 50, breakMin: 10 },
} as const;

/** "saved" means the lengths from Settings, used when they match no preset. */
export const PRESET_IDS = ["25-5", "50-10", "saved"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

/** What a focus session is started with: the lengths, and whether its time is study time. */
export type SessionConfig = TimerConfig & { countsAsStudy?: boolean };

export function presetOf(timer: Pick<TimerConfig, "focusMin" | "breakMin">): PresetId {
  for (const id of ["25-5", "50-10"] as const) {
    if (timer.focusMin === PRESETS[id].focusMin && timer.breakMin === PRESETS[id].breakMin) return id;
  }
  return "saved";
}

/** A preset only changes the two lengths; long break and rounds stay as saved. */
export function sessionConfig(saved: TimerConfig, preset: PresetId = "saved", countsAsStudy = true): SessionConfig {
  const lengths = preset === "saved" ? {} : PRESETS[preset];
  return { ...saved, ...lengths, ...(countsAsStudy ? {} : { countsAsStudy: false }) };
}

/** Sessions started before this choice existed have no flag, and they count. */
export function countsAsStudy(config: SessionConfig): boolean {
  return config.countsAsStudy !== false;
}
