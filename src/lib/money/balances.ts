// Wallet balances from the single ledger. A balance is the opening balance plus
// everything that moved in, minus everything that moved out.
//
//   income    + into the wallet
//   expense   - out of the wallet
//   saving    - out of the wallet (it goes to a goal; it is not "spending")
//   transfer  - out of one wallet, + into another

export type TransactionKind = "expense" | "income" | "transfer" | "saving";

export interface LedgerTotal {
  walletId: string;
  toWalletId: string | null;
  kind: TransactionKind;
  /** The sum of all amounts for this wallet, destination and kind. */
  amount: number;
}

export function walletBalances(
  wallets: { id: string; openingBalance: number }[],
  totals: LedgerTotal[],
): Map<string, number> {
  const balance = new Map(wallets.map((w) => [w.id, w.openingBalance]));
  const add = (id: string | null, delta: number) => {
    if (id !== null && balance.has(id)) balance.set(id, balance.get(id)! + delta);
  };
  for (const t of totals) {
    if (t.kind === "income") add(t.walletId, t.amount);
    else if (t.kind === "transfer") {
      add(t.walletId, -t.amount);
      add(t.toWalletId, t.amount);
    } else add(t.walletId, -t.amount);
  }
  return balance;
}

/** The total across the wallets you pass in. */
export function totalBalance(balances: Map<string, number>, walletIds: string[]): number {
  return walletIds.reduce((sum, id) => sum + (balances.get(id) ?? 0), 0);
}
