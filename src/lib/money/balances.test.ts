import { test } from "node:test";
import assert from "node:assert/strict";
import { totalBalance, walletBalances, type LedgerTotal } from "./balances";

const wallets = [
  { id: "cash", openingBalance: 100_000 },
  { id: "bank", openingBalance: 1_000_000 },
];

const total = (t: Partial<LedgerTotal> & Pick<LedgerTotal, "walletId" | "kind" | "amount">): LedgerTotal => ({ toWalletId: null, ...t });

test("no movements: the opening balances", () => {
  const b = walletBalances(wallets, []);
  assert.equal(b.get("cash"), 100_000);
  assert.equal(b.get("bank"), 1_000_000);
});

test("income adds, expenses and savings subtract", () => {
  const b = walletBalances(wallets, [
    total({ walletId: "bank", kind: "income", amount: 2_000_000 }),
    total({ walletId: "bank", kind: "expense", amount: 350_000 }),
    total({ walletId: "bank", kind: "saving", amount: 150_000 }),
  ]);
  assert.equal(b.get("bank"), 2_500_000);
});

test("a transfer moves money and changes nothing overall", () => {
  const b = walletBalances(wallets, [total({ walletId: "bank", toWalletId: "cash", kind: "transfer", amount: 200_000 })]);
  assert.equal(b.get("bank"), 800_000);
  assert.equal(b.get("cash"), 300_000);
  assert.equal(totalBalance(b, ["cash", "bank"]), 1_100_000);
});

test("a balance can go negative: it is shown, never blocked", () => {
  const b = walletBalances(wallets, [total({ walletId: "cash", kind: "expense", amount: 150_000 })]);
  assert.equal(b.get("cash"), -50_000);
});

test("movements for an unknown wallet are ignored", () => {
  const b = walletBalances(wallets, [total({ walletId: "ghost", kind: "income", amount: 5 })]);
  assert.equal(totalBalance(b, ["cash", "bank"]), 1_100_000);
});

test("total over a chosen set of wallets", () => {
  const b = walletBalances(wallets, []);
  assert.equal(totalBalance(b, ["bank"]), 1_000_000);
  assert.equal(totalBalance(b, []), 0);
});
