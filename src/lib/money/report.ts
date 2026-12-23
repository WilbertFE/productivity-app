import { addDays, diffDays } from "../dates";
import { cycleFor, previousCycle, type Cycle } from "./cycle";

// Pure helpers for the money report: which cycles a range covers, and how
// daily rows fold into per-cycle and per-category totals.

export type MoneyRange = "cycle" | "last" | "three" | "all";

export const MONEY_RANGE_LABELS: Record<MoneyRange, string> = {
  cycle: "This cycle",
  last: "Last cycle",
  three: "3 cycles",
  all: "All time",
};

/** The most cycles "all time" will list, so the chart stays readable. */
export const MAX_CYCLES = 24;

/** The cycles a range covers, oldest first. `firstDay` is the earliest entry (for "all"). */
export function cyclesFor(range: MoneyRange, today: string, startDay: number, firstDay: string | null): Cycle[] {
  const current = cycleFor(today, startDay);
  if (range === "cycle") return [current];
  if (range === "last") return [previousCycle(current, startDay)];
  if (range === "three") {
    const two = previousCycle(current, startDay);
    return [previousCycle(two, startDay), two, current];
  }
  const out: Cycle[] = [current];
  while (out.length < MAX_CYCLES && firstDay !== null && out[0].start > firstDay) {
    out.unshift(previousCycle(out[0], startDay));
  }
  return out;
}

export interface DayAmount {
  day: string;
  kind: "expense" | "income" | "saving";
  categoryId: string | null;
  amount: number;
}

export interface CycleTotals {
  start: string;
  end: string;
  income: number;
  expense: number;
  saving: number;
}

/** Folds day rows into one total per cycle. */
export function totalsPerCycle(rows: DayAmount[], cycles: Cycle[]): CycleTotals[] {
  const out = cycles.map((c) => ({ start: c.start, end: c.end, income: 0, expense: 0, saving: 0 }));
  for (const r of rows) {
    const slot = out.find((c) => r.day >= c.start && r.day <= c.end);
    if (slot) slot[r.kind] += r.amount;
  }
  return out;
}

export interface CategoryShare {
  categoryId: string | null;
  spent: number;
  /** Share of all spending, as a whole percent. */
  percent: number;
}

/** Spending per category, biggest first. */
export function spendByCategory(rows: DayAmount[]): CategoryShare[] {
  const byCat = new Map<string | null, number>();
  let total = 0;
  for (const r of rows) {
    if (r.kind !== "expense") continue;
    byCat.set(r.categoryId, (byCat.get(r.categoryId) ?? 0) + r.amount);
    total += r.amount;
  }
  return [...byCat.entries()]
    .map(([categoryId, spent]) => ({ categoryId, spent, percent: total === 0 ? 0 : Math.round((spent / total) * 100) }))
    .sort((a, b) => b.spent - a.spent);
}

/** Expense per day over one cycle, every day present (0 when nothing was spent). Future days are null. */
export function dailySpend(rows: DayAmount[], cycle: Cycle, today: string): { day: string; spent: number | null }[] {
  const byDay = new Map<string, number>();
  for (const r of rows) if (r.kind === "expense") byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.amount);
  return Array.from({ length: diffDays(cycle.start, cycle.end) + 1 }, (_, i) => {
    const day = addDays(cycle.start, i);
    return { day, spent: day > today ? null : (byDay.get(day) ?? 0) };
  });
}
