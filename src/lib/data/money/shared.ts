import "server-only";
import { run, type Queryable } from "../../db";
import { RuleError } from "../../errors";
import type { TransactionKind } from "../../money/types";

const TABLES = {
  wallet: "money_wallets",
  category: "money_categories",
  goal: "money_goals",
  bill: "money_bills",
  debt: "money_debts",
} as const;

/** Throws a 404-style rule error unless the row exists and belongs to this user. */
export async function assertOwned(
  db: Queryable,
  userId: string,
  what: keyof typeof TABLES,
  id: string | null | undefined,
): Promise<void> {
  if (!id) return;
  const rows = await run(db, `select 1 from ${TABLES[what]} where id = $1 and user_id = $2`, [id, userId]);
  if (rows.length === 0) throw new RuleError(`That ${what} was not found`, 404);
}

export interface LedgerEntry {
  kind: TransactionKind;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  goalId: string | null;
}

/**
 * Everything an entry points at must be this user's, wallets must be active,
 * and a category must match the entry (expense category for an expense, and so on).
 */
export async function assertLedgerRefs(db: Queryable, userId: string, e: LedgerEntry): Promise<void> {
  await assertOwned(db, userId, "wallet", e.walletId);
  await assertOwned(db, userId, "wallet", e.toWalletId);
  await assertOwned(db, userId, "goal", e.goalId);
  await assertOwned(db, userId, "category", e.categoryId);

  const wallets = await run<{ id: string; archived: boolean }>(
    db,
    "select id, archived from money_wallets where user_id = $1 and id = any($2::uuid[])",
    [userId, [e.walletId, e.toWalletId].filter(Boolean)],
  );
  if (wallets.some((w) => w.archived)) throw new RuleError("That wallet is archived. Restore it first.", 409);

  if (e.categoryId) {
    const rows = await run<{ kind: string }>(db, "select kind from money_categories where id = $1", [e.categoryId]);
    if (rows[0] && rows[0].kind !== e.kind) {
      throw new RuleError(`Pick ${e.kind === "income" ? "an income" : "an expense"} category`, 400);
    }
  }
}
