import { generateValidated } from "../ai/json";
import type { AiProvider } from "../ai/provider";
import { basicSummary } from "./fallback";
import { buildPrompt } from "./prompt";
import type { WeekStats } from "./stats";
import { reviewSummarySchema, type ReviewSummary, type SummarySource } from "./summary";

export interface WrittenReview {
  summary: ReviewSummary;
  source: SummarySource;
  /** Whether the AI helper was actually asked (counts toward the weekly limit). */
  asked: boolean;
}

/**
 * Writes the review. With a provider it asks the AI helper; on ANY failure
 * (no key, wrong model name, quota, timeout, invalid reply) or when there is no
 * provider it returns the built-in basic summary instead. It never throws.
 */
export async function writeReview(stats: WeekStats, provider: AiProvider | null): Promise<WrittenReview> {
  if (provider) {
    try {
      const { system, user } = buildPrompt(stats);
      const summary = await generateValidated(provider, { system, prompt: user, schema: reviewSummarySchema });
      return { summary, source: provider.name, asked: true };
    } catch {
      return { summary: basicSummary(stats), source: "basic", asked: true };
    }
  }
  return { summary: basicSummary(stats), source: "basic", asked: false };
}
