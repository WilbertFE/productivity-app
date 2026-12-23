import "server-only";
import { query, withTransaction, lockUser, run } from "../../db";
import { RuleError } from "../../errors";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  type Category,
  type CategoryKind,
} from "../../money/types";
import type { CategoryCreate, CategoryPatch } from "../../validation/money";
import { isUniqueViolation } from "../../api";

interface Row {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  archived: boolean;
  sort_order: number;
}

const COLUMNS = "id, name, kind, icon, archived, sort_order";

const toCategory = (r: Row): Category => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  icon: r.icon,
  archived: r.archived,
  sortOrder: r.sort_order,
});

/**
 * Creates the starter categories the first time you open Money. It runs only
 * while you have none, so a category you delete later does not come back.
 */
export async function ensureDefaultCategories(userId: string): Promise<void> {
  const [{ count }] = await query<{ count: number }>(
    "select count(*)::int as count from money_categories where user_id = $1",
    [userId],
  );
  if (count > 0) return;
  await withTransaction(async (client) => {
    await lockUser(client, userId);
    const again = await run<{ count: number }>(client, "select count(*)::int as count from money_categories where user_id = $1", [userId]);
    if (again[0].count > 0) return;
    const all = [
      ...DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({ ...c, kind: "expense", order: i })),
      ...DEFAULT_INCOME_CATEGORIES.map((c, i) => ({ ...c, kind: "income", order: i })),
    ];
    for (const c of all) {
      await run(
        client,
        "insert into money_categories (user_id, name, kind, icon, sort_order) values ($1, $2, $3, $4, $5)",
        [userId, c.name, c.kind, c.icon, c.order],
      );
    }
  });
}

export async function listCategories(userId: string): Promise<Category[]> {
  await ensureDefaultCategories(userId);
  const rows = await query<Row>(
    `select ${COLUMNS} from money_categories where user_id = $1 order by archived, kind, sort_order, name`,
    [userId],
  );
  return rows.map(toCategory);
}

export async function createCategory(userId: string, input: CategoryCreate): Promise<Category> {
  try {
    const rows = await query<Row>(
      `insert into money_categories (user_id, name, kind, icon, sort_order)
       values ($1, $2, $3, $4, (select coalesce(max(sort_order), -1) + 1 from money_categories where user_id = $1 and kind = $3))
       returning ${COLUMNS}`,
      [userId, input.name, input.kind, input.icon],
    );
    return toCategory(rows[0]);
  } catch (err) {
    if (isUniqueViolation(err)) throw new RuleError("You already have a category with that name", 409);
    throw err;
  }
}

export async function updateCategory(userId: string, id: string, patch: CategoryPatch): Promise<Category> {
  try {
    const rows = await query<Row>(
      `update money_categories
          set name = coalesce($3, name), icon = coalesce($4, icon), archived = coalesce($5, archived)
        where id = $1 and user_id = $2
        returning ${COLUMNS}`,
      [id, userId, patch.name ?? null, patch.icon ?? null, patch.archived ?? null],
    );
    if (!rows[0]) throw new RuleError("Category not found", 404);
    return toCategory(rows[0]);
  } catch (err) {
    if (isUniqueViolation(err)) throw new RuleError("You already have a category with that name", 409);
    throw err;
  }
}

/** Entries keep their amount but lose the category (set null). Budgets for it go with it. */
export async function deleteCategory(userId: string, id: string): Promise<boolean> {
  const rows = await query("delete from money_categories where id = $1 and user_id = $2 returning id", [id, userId]);
  return rows.length > 0;
}
