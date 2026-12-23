import { z } from "zod";
import { isValidTimeZone } from "../dates";

export const timerSchema = z.object({
  method: z.literal("pomodoro"),
  focusMin: z.number().int().min(1).max(180),
  breakMin: z.number().int().min(1).max(60),
  longBreakMin: z.number().int().min(1).max(90),
  rounds: z.number().int().min(1).max(12),
});
export type TimerConfig = z.infer<typeof timerSchema>;

export const DEFAULT_TIMER: TimerConfig = {
  method: "pomodoro",
  focusMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  rounds: 4,
};

export const THEMES = ["light", "dark", "system"] as const;

export const settingsPatchSchema = z
  .object({
    timezone: z.string().refine(isValidTimeZone, "Unknown time zone"),
    theme: z.enum(THEMES),
    timer: timerSchema,
  })
  .partial();
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;

export interface Settings {
  /** null until the browser reports it on first sign-in */
  timezone: string | null;
  theme: (typeof THEMES)[number];
  timer: TimerConfig;
}
