import { z } from "zod";
import { isValidDay } from "../dates";

const day = z.string().refine(isValidDay, "Invalid day");

export const reviewQuerySchema = z.object({
  /** Any day in the week to show. Left out means the current week. */
  week: day.optional(),
});

export const reviewGenerateSchema = z.object({
  week: day.optional(),
});

export const reviewNoteSchema = z.object({
  week: day.optional(),
  note: z.string().trim().max(300, "Keep it under 300 characters").nullable(),
});
