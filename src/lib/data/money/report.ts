import "server-only";
import { query } from "../../db";
import { previousCycle, type Cycle } from "../../money/cycle";
import {
  cyclesFor,
  dailySpend,
  spendByCategory,
  totalsPerCycle,
  type CategoryShare,
  type CycleTotals,
  type DayAmount,
  type MoneyRange,
} from "../../money/report";
import type { Category } from "../../money/types";
import { listBudgets, type BudgetRow } from "./budgets";
import { listCategories } from "./categories";
import { getMoneySettings } from "./settings";

export interface MoneyReport {
  range: MoneyRange;
  cycles: Cycle[];
  from: string;
  to: string;
  income: number;
  expense: number;
  saving: number;
  /** Income minus spending minus savings: what stayed in your wallets. Can be negative. */
  kept: number;
  byCategory: (CategoryShare & { name: string; icon: string })[];
  perCycle: CycleTotals[];
  /** One cycle only: spending per day. */
  daily: { day: string; spent: number | null }[] | null;
  /** One cycle only: how each budget did. */
  budgets: (BudgetRow & { name: string; icon: string })[] | null;
  categories: Category[];
  /** Spending in the cycle before the first one shown, for a neutral comparison. */
  previousExpense: number | null;
  empty: boolean;
}

export async function loadMoneyReport(userId: string, today: string, range: MoneyRange): Promise<MoneyReport> {
  const settings = await getMoneySettings(userId);
  const [first] = await query<{ first: string | null }>(
    "select min(day) as first from money_transactions where user_id = $1",
    [userId],
  );
  const cycles = cyclesFor(range, today, settings.cycleStartDay, first?.first ?? null);
  const from = cycles[0].start;
  const to = cycles[cycles.length - 1].end;
  const single = cycles.length === 1;
  const before = previousCycle(cycles[0], settings.cycleStartDay);

  const [rows, categories, previous] = await Promise.all([
    query<{ day: string; kind: DayAmount["kind"]; category_id: string | null; amount: number }>(
      `select day, kind, category_id, sum(amount) as amount from money_transactions
        where user_id = $1 and day between $2 and $3 and kind in ('expense', 'income', 'saving')
        group by day, kind, category_id`,
      [userId, from, to],
    ),
    listCategories(userId),
    // The cycle just before the first one shown.
    query<{ spent: number }>(
      `select coalesce(sum(amount), 0) as spent from money_transactions
        where user_id = $1 and kind = 'expense' and day < $2 and day >= $3`,
      [userId, from, before.start],
    ),
  ]);

  const day: DayAmount[] = rows.map((r) => ({
    day: r.day,
    kind: r.kind,
    categoryId: r.category_id,
    amount: Number(r.amount),
  }));
  const perCycle = totalsPerCycle(day, cycles);
  const sum = (k: "income" | "expense" | "saving") => perCycle.reduce((s, c) => s + c[k], 0);
  const names = new Map(categories.map((c) => [c.id, c]));
  const byCategory = spendByCategory(day).map((c) => ({
    ...c,
    name: c.categoryId ? (names.get(c.categoryId)?.name ?? "Removed category") : "No category",
    icon: c.categoryId ? (names.get(c.categoryId)?.icon ?? "circle") : "circle",
  }));
  const budgets = single
    ? (await listBudgets(userId, cycles[0])).map((b) => ({
        ...b,
        name: names.get(b.categoryId)?.name ?? "Removed category",
        icon: names.get(b.categoryId)?.icon ?? "circle",
      }))
    : null;

  return {
    range,
    cycles,
    from,
    to,
    income: sum("income"),
    expense: sum("expense"),
    saving: sum("saving"),
    kept: sum("income") - sum("expense") - sum("saving"),
    byCategory,
    perCycle,
    daily: single ? dailySpend(day, cycles[0], today) : null,
    budgets,
    categories,
    previousExpense: first?.first && first.first < from ? Number(previous[0]?.spent ?? 0) : null,
    empty: !first?.first,
  };
}
