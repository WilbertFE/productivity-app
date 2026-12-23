import "server-only";
import { query, run, withTransaction, lockUser, type Queryable } from "../../db";
import { RuleError } from "../../errors";
import type { Transaction, TransactionKind } from "../../money/types";
import type { TransactionCreate, TransactionPatch, TransactionQuery } from "../../validation/money";
import { assertLedgerRefs } from "./shared";

interface Row {
  id: string;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  kind: TransactionKind;
  amount: number;
  day: string;
  note: string | null;
  bill_id: string | null;
  goal_id: string | null;
}

export const TX_COLUMNS = "id, wallet_id, to_wallet_id, category_id, kind, amount, day, note, bill_id, goal_id";

export const toTransaction = (r: Row): Transaction => ({
  id: r.id,
  walletId: r.wallet_id,
  toWalletId: r.to_wallet_id,
  categoryId: r.category_id,
  kind: r.kind,
  amount: Number(r.amount),
  day: r.day,
  note: r.note,
  billId: r.bill_id,
  goalId: r.goal_id,
});

export async function listTransactions(userId: string, q: Partial<TransactionQuery> = {}): Promise<Transaction[]> {
  const rows = await query<Row>(
    `select ${TX_COLUMNS} from money_transactions
      where user_id = $1
        and ($2::date is null or day >= $2)
        and ($3::date is null or day <= $3)
        and ($4::uuid is null or wallet_id = $4 or to_wallet_id = $4)
        and ($5::uuid is null or category_id = $5)
        and ($6::text is null or kind = $6)
      order by day desc, created_at desc
      limit $7`,
    [userId, q.from ?? null, q.to ?? null, q.walletId ?? null, q.categoryId ?? null, q.kind ?? null, q.limit ?? 200],
  );
  return rows.map(toTransaction);
}

/** Inserts one ledger entry. Used by the API and by bill and goal helpers, inside their transactions. */
export async function insertTransaction(
  db: Queryable,
  userId: string,
  t: {
    kind: TransactionKind;
    walletId: string;
    toWalletId?: string | null;
    categoryId?: string | null;
    goalId?: string | null;
    billId?: string | null;
    amount: number;
    day: string;
    note?: string | null;
  },
): Promise<Transaction> {
  await assertLedgerRefs(db, userId, {
    kind: t.kind,
    walletId: t.walletId,
    toWalletId: t.toWalletId ?? null,
    categoryId: t.categoryId ?? null,
    goalId: t.goalId ?? null,
  });
  const rows = await run<Row>(
    db,
    `insert into money_transactions (user_id, wallet_id, to_wallet_id, category_id, kind, amount, day, note, bill_id, goal_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning ${TX_COLUMNS}`,
    [
      userId,
      t.walletId,
      t.toWalletId ?? null,
      t.categoryId ?? null,
      t.kind,
      t.amount,
      t.day,
      t.note || null,
      t.billId ?? null,
      t.goalId ?? null,
    ],
  );
  return toTransaction(rows[0]);
}

export async function createTransaction(userId: string, input: TransactionCreate, today: string): Promise<Transaction> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    return insertTransaction(client, userId, { ...input, day: input.day ?? today });
  });
}

export async function updateTransaction(userId: string, id: string, patch: TransactionPatch): Promise<Transaction> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const found = await run<Row>(client, `select ${TX_COLUMNS} from money_transactions where id = $1 and user_id = $2`, [id, userId]);
    if (!found[0]) throw new RuleError("Entry not found", 404);
    const cur = toTransaction(found[0]);

    const next = {
      walletId: patch.walletId ?? cur.walletId,
      toWalletId: patch.toWalletId === undefined ? cur.toWalletId : patch.toWalletId,
      categoryId: patch.categoryId === undefined ? cur.categoryId : patch.categoryId,
      amount: patch.amount ?? cur.amount,
      day: patch.day ?? cur.day,
      note: patch.note === undefined ? cur.note : patch.note,
    };
    // The kind never changes, so check what that kind allows.
    if (cur.kind === "transfer") {
      if (!next.toWalletId || next.toWalletId === next.walletId) throw new RuleError("Pick two different wallets", 400);
    } else if (next.toWalletId) throw new RuleError("Only transfers have a destination", 400);
    if ((cur.kind === "transfer" || cur.kind === "saving") && next.categoryId) throw new RuleError("No category needed", 400);

    await assertLedgerRefs(client, userId, {
      kind: cur.kind,
      walletId: next.walletId,
      toWalletId: next.toWalletId,
      categoryId: next.categoryId,
      goalId: cur.goalId,
    });
    const rows = await run<Row>(
      client,
      `update money_transactions
          set wallet_id = $3, to_wallet_id = $4, category_id = $5, amount = $6, day = $7, note = $8
        where id = $1 and user_id = $2 returning ${TX_COLUMNS}`,
      [id, userId, next.walletId, next.toWalletId, next.categoryId, next.amount, next.day, next.note || null],
    );
    return toTransaction(rows[0]);
  });
}

export async function deleteTransaction(userId: string, id: string): Promise<boolean> {
  const rows = await query("delete from money_transactions where id = $1 and user_id = $2 returning id", [id, userId]);
  return rows.length > 0;
}
