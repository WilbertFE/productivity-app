import { z } from "zod";

// The shape of a written review. Both the AI helper and the built-in basic
// summary produce exactly this, and the page only ever renders this.

const line = z.string().trim().min(1).max(160);

export const reviewSummarySchema = z.object({
  /** One sentence about the week. */
  headline: z.string().trim().min(1).max(120),
  /** What went well. */
  wins: z.array(line).max(3),
  /** What did not get done, in neutral words. */
  slipped: z.array(line).max(3),
  /** Small, concrete steps for next week. */
  nextWeek: z.array(line).min(1).max(3),
  encouragement: z.string().trim().max(160).nullish(),
});

export type ReviewSummary = z.infer<typeof reviewSummarySchema>;

export const SUMMARY_SOURCES = ["gemini", "basic"] as const;
export type SummarySource = (typeof SUMMARY_SOURCES)[number];
