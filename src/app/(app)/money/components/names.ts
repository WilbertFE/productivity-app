import type { Category, Wallet } from "@/lib/money/types";

/** Lookup tables the list components use to show names instead of ids. */
export function namesOf(wallets: Pick<Wallet, "id" | "name">[], categories: Category[], goals: { id: string; name: string }[] = []) {
  return {
    wallets: Object.fromEntries(wallets.map((w) => [w.id, w.name])),
    categories: Object.fromEntries(categories.map((c) => [c.id, c])),
    goals: Object.fromEntries(goals.map((g) => [g.id, g.name])),
  };
}
