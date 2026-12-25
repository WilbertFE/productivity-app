import { z } from "zod";
import { isValidDay, isValidTime } from "../dates";

export const dayField = z.string().refine(isValidDay, "Invalid day");
const timeField = z.string().refine(isValidTime, "Use HH:mm");
const title = z.string().trim().min(1, "Write the task first").max(200);

export const taskCreateSchema = z.object({
  title,
  /** Put the task straight into that day's plan. Omit to leave it in the dump. */
  day: dayField.nullish(),
  weeklyGoalId: z.uuid().nullish(),
});

export const taskPatchSchema = z
  .object({
    title: title.optional(),
    day: dayField.nullable().optional(),
    isPriority: z.boolean().optional(),
    start: timeField.nullable().optional(),
    end: timeField.nullable().optional(),
    done: z.boolean().optional(),
    remindMinutes: z.union([z.literal(30), z.literal(60)]).nullable().optional(),
    /** Link the task to a weekly goal, or null to unlink. */
    weeklyGoalId: z.uuid().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

export const tasksQuerySchema = z.union([
  z.object({ scope: z.literal("backlog") }),
  z.object({ scope: z.literal("day").optional(), day: dayField }),
]);

export type TaskCreate = z.infer<typeof taskCreateSchema>;
export type TaskPatch = z.infer<typeof taskPatchSchema>;
