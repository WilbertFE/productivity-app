import "server-only";
import { query } from "../../db";
import { cycleFor, daysLeft, type Cycle } from "../../money/cycle";
import { safeToSpend, type SafeToSpend } from "../../money/safe-to-spend";
import type { Category, MoneySettings, Transaction, WalletWithBalance } from "../../money/types";
import { listBudgets, type BudgetRow } from "./budgets";
import { listBills, type BillInCycle } from "./bills";
import { listCategories } from "./categories";
import { listGoals, type Goal } from "./goals";
import { getMoneySettings } from "./settings";
import { listTransactions } from "./transactions";
import { listWallets } from "./wallets";

export interface MoneyOverview {
  today: string;
  settings: MoneySettings;
  cycle: Cycle;
  daysLeft: number;
  wallets: WalletWithBalance[];
  /** Sum over wallets that are not archived. */
  totalBalance: number;
  safe: SafeToSpend;
  spentToday: number;
  /** Totals inside the current cycle. */
  cycleIncome: number;
  cycleSpent: number;
  cycleSaved: number;
  /** Unpaid bills of this cycle, soonest first. */
  bills: BillInCycle[];
  unpaidBills: number;
  /** Budgets of this cycle, fullest first. */
  budgets: BudgetRow[];
  categories: Category[];
  recent: Transaction[];
  goals: Goal[];
}

/** Everything the Money overview page shows, in one go. */
export async function loadOverview(userId: string, today: string): Promise<MoneyOverview> {
  const settings = await getMoneySettings(userId);
  const cycle = cycleFor(today, settings.cycleStartDay);
  const left = daysLeft(cycle, today);

  const [wallets, categories, bills, budgets, recent, goals, totals] = await Promise.all([
    listWallets(userId),
    listCategories(userId),
    listBills(userId, cycle, today),
    listBudgets(userId, cycle),
    listTransactions(userId, { limit: 6 }),
    listGoals(userId),
    query<{ kind: string; in_cycle: number; on_day: number }>(
      `select kind,
              coalesce(sum(amount) filter (where day between $2 and $3), 0) as in_cycle,
              coalesce(sum(amount) filter (where day = $4), 0) as on_day
         from money_transactions where user_id = $1 and kind in ('expense', 'income', 'saving') group by kind`,
      [userId, cycle.start, cycle.end, today],
    ),
  ]);

  const sum = (kind: string, field: "in_cycle" | "on_day") => Number(totals.find((t) => t.kind === kind)?.[field] ?? 0);
  const active = wallets.filter((w) => !w.archived);
  const totalBalance = active.reduce((s, w) => s + w.balance, 0);
  const unpaid = bills.filter((b) => b.active && !b.paid);
  const unpaidBills = unpaid.reduce((s, b) => s + b.amount, 0);
  const spentToday = sum("expense", "on_day");

  return {
    today,
    settings,
    cycle,
    daysLeft: left,
    wallets,
    totalBalance,
    safe: safeToSpend({ balance: totalBalance, unpaidBills, daysLeft: left, spentToday }),
    spentToday,
    cycleIncome: sum("income", "in_cycle"),
    cycleSpent: sum("expense", "in_cycle"),
    cycleSaved: sum("saving", "in_cycle"),
    bills: unpaid,
    unpaidBills,
    budgets: [...budgets].sort((a, b) => b.percent - a.percent),
    categories,
    recent,
    goals: goals.filter((g) => !g.archived),
  };
}
