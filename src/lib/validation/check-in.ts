import { z } from "zod";
import { dayField } from "./tasks";

const scale = z.number().int().min(1).max(5);
const note = z.string().trim().max(200);

/** POST: check in for today. Mood, energy and note are optional extras. */
export const checkInCreateSchema = z.object({
  mood: scale.optional(),
  energy: scale.optional(),
  note: note.optional(),
});

/** PATCH: change today's extras. null clears one. */
export const checkInPatchSchema = z
  .object({
    mood: scale.nullable().optional(),
    energy: scale.nullable().optional(),
    note: note.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

/** GET: no params = today; from and to = a range. */
export const checkInQuerySchema = z.union([z.object({ from: dayField, to: dayField }), z.object({})]);

export type CheckInCreate = z.infer<typeof checkInCreateSchema>;
export type CheckInPatch = z.infer<typeof checkInPatchSchema>;
