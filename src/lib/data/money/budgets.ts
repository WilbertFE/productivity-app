import "server-only";
import { query, run, withTransaction } from "../../db";
import { RuleError } from "../../errors";
import { budgetProgress, type BudgetProgress } from "../../money/budgets";
import type { Cycle } from "../../money/cycle";
import type { BudgetUpsert } from "../../validation/money";
import { assertOwned } from "./shared";

export interface BudgetRow extends BudgetProgress {
  id: string;
  categoryId: string;
}

/** Expense totals per category inside a cycle. Uncategorised spending is under `null`. */
export async function spentByCategory(userId: string, from: string, to: string): Promise<Map<string | null, number>> {
  const rows = await query<{ category_id: string | null; spent: number }>(
    `select category_id, sum(amount) as spent from money_transactions
      where user_id = $1 and kind = 'expense' and day between $2 and $3 group by category_id`,
    [userId, from, to],
  );
  return new Map(rows.map((r) => [r.category_id, Number(r.spent)]));
}

/** Every budget with how much of it is used in this cycle. */
export async function listBudgets(userId: string, cycle: Cycle): Promise<BudgetRow[]> {
  const [rows, spent] = await Promise.all([
    query<{ id: string; category_id: string; monthly_limit: number }>(
      "select id, category_id, monthly_limit from money_budgets where user_id = $1",
      [userId],
    ),
    spentByCategory(userId, cycle.start, cycle.end),
  ]);
  return rows.map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    ...budgetProgress(spent.get(r.category_id) ?? 0, Number(r.monthly_limit)),
  }));
}

/** Sets the limit for a category, replacing any earlier one. */
export async function upsertBudget(userId: string, input: BudgetUpsert): Promise<{ id: string }> {
  return withTransaction(async (client) => {
    await assertOwned(client, userId, "category", input.categoryId);
    const cat = await run<{ kind: string }>(client, "select kind from money_categories where id = $1", [input.categoryId]);
    if (cat[0]?.kind !== "expense") throw new RuleError("Budgets are for expense categories", 400);
    const rows = await run<{ id: string }>(
      client,
      `insert into money_budgets (user_id, category_id, monthly_limit) values ($1, $2, $3)
       on conflict (user_id, category_id) do update set monthly_limit = excluded.monthly_limit
       returning id`,
      [userId, input.categoryId, input.monthlyLimit],
    );
    return rows[0];
  });
}

export async function deleteBudget(userId: string, id: string): Promise<boolean> {
  const rows = await query("delete from money_budgets where id = $1 and user_id = $2 returning id", [id, userId]);
  return rows.length > 0;
}
