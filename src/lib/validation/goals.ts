import { z } from "zod";
import { isValidDay } from "../dates";
import { GOAL_LEVELS, GOAL_STATUSES } from "../goals/types";

// Zod checks the shape of the input. The SMART rules (specific, measurable,
// time-bound, the 3 monthly goals limit) are checked in lib/goals/smart.ts by
// the data layer on every create and edit, so they cannot be skipped from the UI.

const day = z.string().refine(isValidDay, "Invalid day");

const fields = {
  title: z.string().trim().min(1, "Write the goal first").max(120),
  metricUnit: z.string().trim().max(20),
  targetValue: z.number().finite().max(1_000_000_000),
  startValue: z.number().finite().min(0).max(1_000_000_000),
  deadline: day,
  why: z.string().trim().max(200).nullish(),
  effortHoursPerWeek: z.number().min(0).max(80).nullish(),
  urgentOverride: z.boolean().nullish(),
};

export const goalCreateSchema = z
  .object({
    level: z.enum(GOAL_LEVELS),
    parentId: z.uuid().nullish(),
    ...fields,
    // Defaults live here only: a patch must not reset what it does not mention.
    startValue: fields.startValue.default(0),
    important: z.boolean().default(true),
  })
  .refine((v) => (v.level === "weekly") === !!v.parentId, {
    message: "A weekly goal needs a monthly goal to belong to, and a monthly goal has none",
    path: ["parentId"],
  });

export const goalPatchSchema = z
  .object({
    title: fields.title.optional(),
    metricUnit: fields.metricUnit.optional(),
    targetValue: fields.targetValue.optional(),
    startValue: fields.startValue.optional(),
    deadline: day.optional(),
    why: fields.why,
    effortHoursPerWeek: fields.effortHoursPerWeek,
    important: z.boolean().optional(),
    urgentOverride: z.boolean().nullable().optional(),
    status: z.enum(GOAL_STATUSES).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

/** Dry run of the SMART check for the form. `goalId` is set when editing. */
export const goalCheckSchema = z.object({
  goalId: z.uuid().nullish(),
  level: z.enum(GOAL_LEVELS),
  parentId: z.uuid().nullish(),
  title: z.string().max(200),
  metricUnit: z.string().max(40),
  targetValue: z.number().finite().max(1_000_000_000).nullish(),
  startValue: z.number().finite().min(0).max(1_000_000_000).nullish(),
  deadline: z.string().max(10),
  why: z.string().max(400).nullish(),
  effortHoursPerWeek: z.number().min(0).max(80).nullish(),
});

// The sign matters: a negative amount corrects a mistake.
export const goalProgressInputSchema = z.object({
  amount: z.number().finite().min(-1_000_000_000).max(1_000_000_000).refine((n) => n !== 0, "Add a number other than 0"),
  day: day.nullish(),
  note: z.string().trim().max(120).nullish(),
});

export const goalProgressDeleteSchema = z.object({ id: z.uuid() });

export const goalsQuerySchema = z.object({
  status: z.enum(["active", "all"]).optional(),
});

export type GoalCreate = z.infer<typeof goalCreateSchema>;
export type GoalPatch = z.infer<typeof goalPatchSchema>;
export type GoalCheck = z.infer<typeof goalCheckSchema>;
export type GoalProgressInput = z.infer<typeof goalProgressInputSchema>;
