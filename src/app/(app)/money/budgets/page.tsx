import { moneyNow } from "@/lib/data/money/context";
import { listBudgets } from "@/lib/data/money/budgets";
import { listCategories } from "@/lib/data/money/categories";
import { dayMonth } from "@/lib/format-day";
import { budgetMessage } from "@/lib/money/budgets";
import { formatRupiah } from "@/lib/money/format";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { BudgetDialog, RemoveBudgetButton } from "../components/budget-editor";
import { CategoryIcon } from "../components/category-icon";
import { Meter } from "../components/meter";

export default async function BudgetsPage() {
  const { userId } = await requireSession();
  const { cycle } = await moneyNow(userId);
  const [categories, budgets] = await Promise.all([listCategories(userId), listBudgets(userId, cycle)]);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const free = categories.filter((c) => c.kind === "expense" && !c.archived && !budgets.some((b) => b.categoryId === c.id));
  const rows = [...budgets].sort((a, b) => b.percent - a.percent);
  const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Budgets</h1>
          <p className="text-muted-foreground">
            {dayMonth(cycle.start)} to {dayMonth(cycle.end)}
          </p>
        </div>
        <BudgetDialog categories={free} />
      </header>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">
          No budgets yet. Pick a category you tend to overspend on (food is a good start) and give it a limit for the cycle.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatRupiah(totalSpent)} used of {formatRupiah(totalLimit)} across {rows.length} {rows.length === 1 ? "budget" : "budgets"}.
          </p>
          <ul className="space-y-3">
            {rows.map((b) => {
              const c = byId.get(b.categoryId);
              const name = c?.name ?? "Category";
              return (
                <li key={b.id} className="space-y-3 rounded-2xl border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <CategoryIcon name={c?.icon ?? "circle"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{name}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {formatRupiah(b.spent)} of {formatRupiah(b.limit)}
                      </p>
                    </div>
                    <BudgetDialog categories={[]} existing={{ id: b.id, categoryId: b.categoryId, name, limit: b.limit }} />
                    <RemoveBudgetButton id={b.id} name={name} />
                  </div>
                  <Meter percent={b.percent} status={b.status} label={`${name} budget used`} />
                  <p className={cn("text-sm tabular-nums", b.status === "ok" ? "text-muted-foreground" : "text-streak-text")}>{budgetMessage(b, formatRupiah)}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
