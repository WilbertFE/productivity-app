import { z } from "zod";

/**
 * Habit types. Each habit has a type, a `target` shaped by that type, and an
 * optional `minimum` (the small version used on a minimum day, core habits only).
 */
export const HABIT_TYPES = [
  "check",
  "quantity",
  "duration",
  "weekly_count",
  "interval",
  "sleep",
  "limit",
  "daily_ratio",
] as const;
export type HabitType = (typeof HABIT_TYPES)[number];

export const HABIT_TYPE_LABELS: Record<HabitType, string> = {
  check: "Done / not done",
  quantity: "Quantity",
  duration: "Duration",
  weekly_count: "Times per week",
  interval: "Every N days",
  sleep: "Sleep",
  limit: "Daily limit",
  daily_ratio: "Yes / no share of days",
};

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const targetSchemas = {
  check: z.object({}),
  quantity: z.object({
    amount: z.number().int().positive().max(100_000),
    unit: z.string().min(1).max(10).default("ml"),
  }),
  duration: z.object({ minutes: z.number().int().positive().max(1440) }),
  weekly_count: z
    .object({
      min: z.number().int().min(1).max(7),
      max: z.number().int().min(1).max(7).optional(),
    })
    .refine((t) => t.max === undefined || t.max >= t.min, "Max must be at least min"),
  interval: z.object({ everyDays: z.number().int().min(1).max(60) }),
  sleep: z.object({
    bedBy: hhmm,
    wakeBy: hhmm,
    minHours: z.number().min(1).max(16),
  }),
  limit: z.object({ maxMinutes: z.number().int().min(0).max(1440) }),
  daily_ratio: z.object({
    minRatio: z.number().min(0).max(1),
    windowDays: z.number().int().min(7).max(365).default(30),
  }),
} satisfies Record<HabitType, z.ZodType>;

/** Only these types have a smaller "minimum day" version. */
export const minimumSchemas = {
  check: z.object({}),
  quantity: z.object({ amount: z.number().int().positive().max(100_000) }),
  duration: z.object({ minutes: z.number().int().positive().max(1440) }),
} satisfies Partial<Record<HabitType, z.ZodType>>;

export type Targets = { [K in HabitType]: z.infer<(typeof targetSchemas)[K]> };
export type Minimums = {
  check: z.infer<typeof minimumSchemas.check>;
  quantity: z.infer<typeof minimumSchemas.quantity>;
  duration: z.infer<typeof minimumSchemas.duration>;
};

export function supportsMinimum(type: HabitType): type is keyof Minimums {
  return type in minimumSchemas;
}

/** Validates a target for a habit type; returns the parsed value or an error message. */
export function parseTarget(type: HabitType, value: unknown) {
  return targetSchemas[type].safeParse(value);
}

export function parseMinimum(type: HabitType, value: unknown) {
  if (value === null || value === undefined) return { success: true as const, data: null };
  if (!supportsMinimum(type)) {
    return { success: false as const, error: new Error(`A ${type} habit has no minimum version`) };
  }
  return minimumSchemas[type].safeParse(value);
}

/** Roles a habit can play in the app, stored in `habits.key`. */
export const HABIT_ROLES = ["study", "plan_day"] as const;
export type HabitRole = (typeof HABIT_ROLES)[number];

const common = {
  name: z.string().trim().min(1).max(80),
  key: z
    .string()
    .regex(/^[a-z0-9_]{1,40}$/)
    .nullish(),
  isCore: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(1000).optional(),
};

const variant = <T extends HabitType>(type: T) =>
  z.object({
    ...common,
    type: z.literal(type),
    target: targetSchemas[type],
    minimum: (supportsMinimum(type) ? minimumSchemas[type as keyof Minimums] : z.null()).nullish(),
  });

/** Create/seed input. The `type` decides which target/minimum shape is valid. */
export const habitInputSchema = z.discriminatedUnion("type", [
  variant("check"),
  variant("quantity"),
  variant("duration"),
  variant("weekly_count"),
  variant("interval"),
  variant("sleep"),
  variant("limit"),
  variant("daily_ratio"),
]);
export type HabitInput = z.infer<typeof habitInputSchema>;

/** A habit as the app uses it (already read from the database). */
export interface Habit {
  id: string;
  key: string | null;
  name: string;
  type: HabitType;
  target: Record<string, unknown>;
  minimum: Record<string, unknown> | null;
  isCore: boolean;
  sortOrder: number;
  archived: boolean;
}

export interface HabitLog {
  id: string;
  habitId: string;
  day: string;
  value: number;
  data: { bedTime?: string; wakeTime?: string } | null;
  source: "manual" | "timer";
}
