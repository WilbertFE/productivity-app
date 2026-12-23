import { z } from "zod";
import { RANGES } from "../progress/ranges";

export const progressQuerySchema = z.object({
  range: z.enum(RANGES).default("week"),
});

export type ProgressQuery = z.infer<typeof progressQuerySchema>;
