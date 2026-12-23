import "server-only";
import { query, run, withTransaction } from "../../db";
import { RuleError } from "../../errors";
import { walletBalances, type LedgerTotal } from "../../money/balances";
import type { Wallet, WalletWithBalance } from "../../money/types";
import type { WalletCreate, WalletPatch } from "../../validation/money";

interface Row {
  id: string;
  name: string;
  kind: Wallet["kind"];
  opening_balance: number;
  archived: boolean;
  sort_order: number;
}

const COLUMNS = "id, name, kind, opening_balance, archived, sort_order";

const toWallet = (r: Row): Wallet => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  openingBalance: r.opening_balance,
  archived: r.archived,
  sortOrder: r.sort_order,
});

/** Sums of the ledger per wallet, destination and kind: the input to balances. */
export async function ledgerTotals(userId: string): Promise<LedgerTotal[]> {
  const rows = await query<{ wallet_id: string; to_wallet_id: string | null; kind: LedgerTotal["kind"]; amount: number }>(
    `select wallet_id, to_wallet_id, kind, sum(amount) as amount
       from money_transactions where user_id = $1 group by wallet_id, to_wallet_id, kind`,
    [userId],
  );
  return rows.map((r) => ({ walletId: r.wallet_id, toWalletId: r.to_wallet_id, kind: r.kind, amount: Number(r.amount) }));
}

/** All wallets (archived ones last) with their current balance. */
export async function listWallets(userId: string): Promise<WalletWithBalance[]> {
  const [rows, totals] = await Promise.all([
    query<Row>(`select ${COLUMNS} from money_wallets where user_id = $1 order by archived, sort_order, created_at`, [userId]),
    ledgerTotals(userId),
  ]);
  const wallets = rows.map(toWallet);
  const balances = walletBalances(wallets, totals);
  return wallets.map((w) => ({ ...w, balance: balances.get(w.id) ?? w.openingBalance }));
}

export async function createWallet(userId: string, input: WalletCreate): Promise<Wallet> {
  const rows = await query<Row>(
    `insert into money_wallets (user_id, name, kind, opening_balance, sort_order)
     values ($1, $2, $3, $4, (select coalesce(max(sort_order), -1) + 1 from money_wallets where user_id = $1))
     returning ${COLUMNS}`,
    [userId, input.name, input.kind, input.openingBalance],
  );
  return toWallet(rows[0]);
}

export async function updateWallet(userId: string, id: string, patch: WalletPatch): Promise<Wallet> {
  const rows = await query<Row>(
    `update money_wallets
        set name = coalesce($3, name),
            kind = coalesce($4, kind),
            opening_balance = coalesce($5, opening_balance),
            archived = coalesce($6, archived)
      where id = $1 and user_id = $2
      returning ${COLUMNS}`,
    [id, userId, patch.name ?? null, patch.kind ?? null, patch.openingBalance ?? null, patch.archived ?? null],
  );
  if (!rows[0]) throw new RuleError("Wallet not found", 404);
  return toWallet(rows[0]);
}

/** A wallet with entries is archived instead of deleted, so history keeps adding up. */
export async function deleteWallet(userId: string, id: string): Promise<void> {
  await withTransaction(async (client) => {
    const used = await run(
      client,
      "select 1 from money_transactions where user_id = $1 and (wallet_id = $2 or to_wallet_id = $2) limit 1",
      [userId, id],
    );
    if (used.length > 0) throw new RuleError("This wallet has entries. Archive it instead.", 409);
    const gone = await run(client, "delete from money_wallets where id = $1 and user_id = $2 returning id", [id, userId]);
    if (gone.length === 0) throw new RuleError("Wallet not found", 404);
  });
}
