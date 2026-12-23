import { z } from "zod";
import { dayField } from "./tasks";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const habitLogSchema = z.object({
  habitId: z.uuid(),
  /** Defaults to today. Up to 30 days back; never the future. */
  day: dayField.optional(),
  /** Amount to add (quantity, duration, limit), or 0/1 for yes/no. Ignored for check-style habits. */
  value: z.number().min(0).max(100_000).optional(),
  /** Sleep only: bed time and wake time. */
  data: z.object({ bedTime: hhmm, wakeTime: hhmm }).optional(),
});

export const habitLogsQuerySchema = z.object({ from: dayField, to: dayField });
export const habitLogDeleteSchema = z.object({ id: z.uuid() });

export type HabitLogInput = z.infer<typeof habitLogSchema>;
