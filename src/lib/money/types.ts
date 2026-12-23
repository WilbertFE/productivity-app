import type { TransactionKind } from "./balances";

export type { TransactionKind };

export const WALLET_KINDS = ["cash", "bank", "ewallet", "other"] as const;
export type WalletKind = (typeof WALLET_KINDS)[number];

export const WALLET_KIND_LABELS: Record<WalletKind, string> = {
  cash: "Cash",
  bank: "Bank",
  ewallet: "E-wallet",
  other: "Other",
};

export type CategoryKind = "expense" | "income";

export interface Wallet {
  id: string;
  name: string;
  kind: WalletKind;
  openingBalance: number;
  archived: boolean;
  sortOrder: number;
}

export interface WalletWithBalance extends Wallet {
  balance: number;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  archived: boolean;
  sortOrder: number;
}

export interface Transaction {
  id: string;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  kind: TransactionKind;
  amount: number;
  day: string;
  note: string | null;
  billId: string | null;
  goalId: string | null;
}

export interface MoneySettings {
  currency: "IDR";
  /** Day of the month the allowance arrives, 1 to 28. */
  cycleStartDay: number;
  /** Expected income per cycle (optional, 0 = not set). */
  monthlyIncome: number;
}

export const DEFAULT_MONEY_SETTINGS: MoneySettings = { currency: "IDR", cycleStartDay: 1, monthlyIncome: 0 };

/** Categories created on the first visit. Generic on purpose: rename or remove them in Money settings. */
export const DEFAULT_EXPENSE_CATEGORIES: { name: string; icon: string }[] = [
  { name: "Rent", icon: "home" },
  { name: "Food", icon: "food" },
  { name: "Transport", icon: "transport" },
  { name: "Study", icon: "study" },
  { name: "Internet and phone", icon: "internet" },
  { name: "Laundry", icon: "laundry" },
  { name: "Health", icon: "health" },
  { name: "Fun", icon: "fun" },
  { name: "Other", icon: "circle" },
];

export const DEFAULT_INCOME_CATEGORIES: { name: string; icon: string }[] = [
  { name: "Allowance", icon: "wallet" },
  { name: "Part-time", icon: "work" },
  { name: "Other", icon: "circle" },
];
