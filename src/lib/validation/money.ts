import { z } from "zod";
import { CATEGORY_ICON_KEYS } from "../money/icons";
import { WALLET_KINDS } from "../money/types";
import { dayField } from "./tasks";

// Amounts are whole rupiah. The cap keeps them safe as JS numbers and bigint.
const MAX_AMOUNT = 1_000_000_000_000;

export const amount = z.number().int("Use whole rupiah").positive("Enter an amount above 0").max(MAX_AMOUNT);
const balance = z.number().int("Use whole rupiah").min(-MAX_AMOUNT).max(MAX_AMOUNT);
const name = (max: number) => z.string().trim().min(1, "Give it a name").max(max);
const note = z.string().trim().max(120);
const uuid = z.uuid();

// ---------- settings ----------

export const moneySettingsPatchSchema = z
  .object({
    cycleStartDay: z.number().int().min(1).max(28),
    monthlyIncome: z.number().int().min(0).max(MAX_AMOUNT),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

// ---------- wallets ----------

export const walletCreateSchema = z.object({
  name: name(40),
  kind: z.enum(WALLET_KINDS).default("cash"),
  openingBalance: balance.default(0),
});

export const walletPatchSchema = z
  .object({
    name: name(40),
    kind: z.enum(WALLET_KINDS),
    openingBalance: balance,
    archived: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

// ---------- categories ----------

const iconKey = z.enum(CATEGORY_ICON_KEYS as [string, ...string[]]);

export const categoryCreateSchema = z.object({
  name: name(40),
  kind: z.enum(["expense", "income"]),
  icon: iconKey.default("circle"),
});

export const categoryPatchSchema = z
  .object({ name: name(40), icon: iconKey, archived: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

// ---------- transactions ----------

export const transactionCreateSchema = z
  .object({
    kind: z.enum(["expense", "income", "transfer", "saving"]),
    walletId: uuid,
    toWalletId: uuid.optional(),
    categoryId: uuid.optional(),
    goalId: uuid.optional(),
    amount,
    day: dayField.optional(),
    note: note.optional(),
  })
  .superRefine((v, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.kind === "transfer") {
      if (!v.toWalletId) bad("toWalletId", "Pick the wallet it goes to");
      else if (v.toWalletId === v.walletId) bad("toWalletId", "Pick a different wallet");
    } else if (v.toWalletId) bad("toWalletId", "Only transfers have a destination");
    if (v.kind === "saving" && !v.goalId) bad("goalId", "Pick the goal this goes to");
    if (v.kind !== "saving" && v.goalId) bad("goalId", "Only savings go to a goal");
    if ((v.kind === "transfer" || v.kind === "saving") && v.categoryId) bad("categoryId", "No category needed");
  });

export const transactionPatchSchema = z
  .object({
    walletId: uuid,
    toWalletId: uuid.nullable(),
    categoryId: uuid.nullable(),
    amount,
    day: dayField,
    note: note.nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

export const transactionQuerySchema = z.object({
  from: dayField.optional(),
  to: dayField.optional(),
  walletId: uuid.optional(),
  categoryId: uuid.optional(),
  kind: z.enum(["expense", "income", "transfer", "saving"]).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

// ---------- budgets ----------

/** Sets (or replaces) the monthly limit for one category. */
export const budgetUpsertSchema = z.object({
  categoryId: uuid,
  monthlyLimit: amount,
});

// ---------- bills ----------

export const billCreateSchema = z.object({
  name: name(60),
  amount,
  dueDay: z.number().int().min(1).max(31),
  categoryId: uuid.optional(),
  walletId: uuid.optional(),
});

export const billPatchSchema = z
  .object({
    name: name(60),
    amount,
    dueDay: z.number().int().min(1).max(31),
    categoryId: uuid.nullable(),
    walletId: uuid.nullable(),
    active: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

/** Marks a bill paid: creates the expense. Amount and wallet default to the bill's own. */
export const billPaySchema = z.object({
  walletId: uuid.optional(),
  amount: amount.optional(),
  day: dayField.optional(),
});

// ---------- goals ----------

export const goalCreateSchema = z.object({
  name: name(60),
  targetAmount: amount,
  deadline: dayField.optional(),
});

export const goalPatchSchema = z
  .object({
    name: name(60),
    targetAmount: amount,
    deadline: dayField.nullable(),
    archived: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

/** Puts money aside for a goal: creates a 'saving' entry out of a wallet. */
export const goalContributionSchema = z.object({
  walletId: uuid,
  amount,
  day: dayField.optional(),
});

// ---------- debts ----------

export const debtCreateSchema = z.object({
  person: name(60),
  direction: z.enum(["owed_to_me", "i_owe"]),
  amount,
  note: note.optional(),
  dueDate: dayField.optional(),
});

export const debtPatchSchema = z
  .object({
    person: name(60),
    amount,
    note: note.nullable(),
    dueDate: dayField.nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");

export const debtPaymentSchema = z.object({
  amount,
  day: dayField.optional(),
});

// ---------- report ----------

export const MONEY_RANGES = ["cycle", "last", "three", "all"] as const;
export type MoneyRange = (typeof MONEY_RANGES)[number];

export const reportQuerySchema = z.object({
  range: z.enum(MONEY_RANGES).default("cycle"),
});

export type MoneySettingsPatch = z.infer<typeof moneySettingsPatchSchema>;
export type WalletCreate = z.infer<typeof walletCreateSchema>;
export type WalletPatch = z.infer<typeof walletPatchSchema>;
export type CategoryCreate = z.infer<typeof categoryCreateSchema>;
export type CategoryPatch = z.infer<typeof categoryPatchSchema>;
export type TransactionCreate = z.infer<typeof transactionCreateSchema>;
export type TransactionPatch = z.infer<typeof transactionPatchSchema>;
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;
export type BudgetUpsert = z.infer<typeof budgetUpsertSchema>;
export type BillCreate = z.infer<typeof billCreateSchema>;
export type BillPatch = z.infer<typeof billPatchSchema>;
export type BillPay = z.infer<typeof billPaySchema>;
export type GoalCreate = z.infer<typeof goalCreateSchema>;
export type GoalPatch = z.infer<typeof goalPatchSchema>;
export type GoalContribution = z.infer<typeof goalContributionSchema>;
export type DebtCreate = z.infer<typeof debtCreateSchema>;
export type DebtPatch = z.infer<typeof debtPatchSchema>;
export type DebtPayment = z.infer<typeof debtPaymentSchema>;
