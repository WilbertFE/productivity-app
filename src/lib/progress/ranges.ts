import { addDays, diffDays, type Day } from "../dates";

export const RANGES = ["week", "month", "quarter", "all"] as const;
export type Range = (typeof RANGES)[number];

export const RANGE_LABELS: Record<Range, string> = {
  week: "Week",
  month: "Month",
  quarter: "3 months",
  all: "All time",
};

const RANGE_DAYS: Record<Exclude<Range, "all">, number> = { week: 7, month: 30, quarter: 90 };

export interface RangeBounds {
  /** First and last day, inclusive. */
  from: Day;
  to: Day;
  days: number;
  /** The period just before, same length. null for all time. */
  previous: { from: Day; to: Day } | null;
  /** How the previous period is named in a sentence, e.g. "the previous 7 days". */
  previousLabel: string | null;
}

export function isRange(value: unknown): value is Range {
  return typeof value === "string" && (RANGES as readonly string[]).includes(value);
}

/**
 * The days a range covers, counted back from today. "All time" starts at the
 * first day anything was recorded (or today, if nothing was).
 */
export function rangeBounds(range: Range, today: Day, firstActivity: Day | null): RangeBounds {
  if (range === "all") {
    const from = firstActivity && firstActivity <= today ? firstActivity : today;
    return { from, to: today, days: diffDays(from, today) + 1, previous: null, previousLabel: null };
  }
  const days = RANGE_DAYS[range];
  const from = addDays(today, -(days - 1));
  return {
    from,
    to: today,
    days,
    previous: { from: addDays(from, -days), to: addDays(from, -1) },
    previousLabel: `the previous ${days} days`,
  };
}

/** Every day from `from` to `to`, inclusive. */
export function daysBetween(from: Day, to: Day): Day[] {
  const n = diffDays(from, to) + 1;
  return n > 0 ? Array.from({ length: n }, (_, i) => addDays(from, i)) : [];
}
