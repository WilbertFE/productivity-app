// "Safe to spend today": what you can spend each remaining day of the cycle and
// still pay your bills. It is a guide, never a rule: nothing blocks a purchase.
//
//   pool      = money in your active wallets at the start of today
//               minus bills still unpaid before the cycle ends
//   per day   = pool / days left (today included), rounded down
//   left today = per day - what you already spent today

export interface SafeToSpendInput {
  /** Sum of active wallet balances right now. */
  balance: number;
  /** Bills due before the cycle ends that are not paid yet. */
  unpaidBills: number;
  /** Days left in the cycle, today included (at least 1). */
  daysLeft: number;
  /** Expenses already logged today (not savings, not transfers). */
  spentToday: number;
}

export interface SafeToSpend {
  /** Left after the bills, before spreading it over the days. Can be negative. */
  pool: number;
  /** The daily allowance, never below 0. */
  perDay: number;
  /** What is still free today: perDay minus today's spending. Can be negative. */
  leftToday: number;
  /** The bills take more than you have: calm message instead of a negative allowance. */
  tight: boolean;
  /** How much the bills exceed your money (0 when not tight). */
  shortBy: number;
}

export function safeToSpend({ balance, unpaidBills, daysLeft, spentToday }: SafeToSpendInput): SafeToSpend {
  const days = Math.max(1, daysLeft);
  // Add today's spending back, so the allowance stays steady through the day
  // instead of shrinking with every purchase.
  const pool = balance + spentToday - unpaidBills;
  const tight = pool < 0;
  const perDay = tight ? 0 : Math.floor(pool / days);
  return { pool, perDay, leftToday: perDay - spentToday, tight, shortBy: tight ? -pool : 0 };
}
