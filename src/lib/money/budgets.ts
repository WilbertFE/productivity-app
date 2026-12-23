// Budget status for one category in one cycle. Going over is information, not
// an alarm: it is shown in amber, never red, and the wording stays calm.

export type BudgetStatus = "ok" | "near" | "over";

export interface BudgetProgress {
  spent: number;
  limit: number;
  /** spent / limit as a whole percent (can pass 100). */
  percent: number;
  /** limit - spent (negative when over). */
  remaining: number;
  status: BudgetStatus;
}

/** From 80% of the limit a budget is "near". */
export const NEAR_THRESHOLD = 0.8;

export function budgetProgress(spent: number, limit: number): BudgetProgress {
  const ratio = limit > 0 ? spent / limit : 0;
  const status: BudgetStatus = spent > limit ? "over" : ratio >= NEAR_THRESHOLD ? "near" : "ok";
  return { spent, limit, percent: Math.round(ratio * 100), remaining: limit - spent, status };
}

/** A short, calm sentence for the status. */
export function budgetMessage(p: BudgetProgress, formatMoney: (n: number) => string): string {
  if (p.status === "over") return `${formatMoney(-p.remaining)} over`;
  if (p.status === "near") return `${formatMoney(p.remaining)} left, almost there`;
  return `${formatMoney(p.remaining)} left`;
}
