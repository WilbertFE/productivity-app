import { ChartTable } from "@/components/charts/chart-table";
import { ColumnChart, type ColumnDatum } from "@/components/charts/column-chart";
import { moneyNow } from "@/lib/data/money/context";
import { loadMoneyReport, type MoneyReport } from "@/lib/data/money/report";
import { dayInitial, dayLabel, dayMonth, dayNumber } from "@/lib/format-day";
import { budgetMessage } from "@/lib/money/budgets";
import { formatRupiah, formatRupiahCompact } from "@/lib/money/format";
import { MONEY_RANGE_LABELS, type MoneyRange } from "@/lib/money/report";
import { MONEY_RANGES } from "@/lib/validation/money";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "../components/category-icon";
import { LinkTabs } from "../components/link-tabs";
import { Meter } from "../components/meter";

const isRange = (v: unknown): v is MoneyRange => typeof v === "string" && (MONEY_RANGES as readonly string[]).includes(v);

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="space-y-1 rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground tabular-nums">{sub}</p>}
    </div>
  );
}

function spendColumns(r: MoneyReport): ColumnDatum[] {
  if (r.daily) {
    const long = r.daily.length > 7;
    return r.daily.map((d) => ({
      key: d.day,
      label: dayLabel(d.day),
      shortLabel: long ? (Number(dayNumber(d.day)) % 5 === 1 ? dayNumber(d.day) : "") : dayInitial(d.day),
      value: d.spent,
      display: formatRupiah(d.spent ?? 0),
    }));
  }
  return r.perCycle.map((c) => ({
    key: c.start,
    label: `${dayMonth(c.start)} to ${dayMonth(c.end)}`,
    shortLabel: dayMonth(c.start),
    value: c.expense,
    display: formatRupiah(c.expense),
  }));
}

export default async function MoneyReportPage({ searchParams }: PageProps<"/money/report">) {
  const { userId } = await requireSession();
  const { range: requested } = await searchParams;
  const range = isRange(requested) ? requested : "cycle";
  const { today } = await moneyNow(userId);
  const r = await loadMoneyReport(userId, today, range);

  const columns = spendColumns(r);
  const top = Math.max(1, ...columns.map((c) => c.value ?? 0));
  const diff = r.previousExpense === null || r.previousExpense === 0 ? null : r.expense - r.previousExpense;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Money report</h1>
        <p className="text-muted-foreground">
          {dayLabel(r.from)} to {dayLabel(r.to)}
        </p>
      </header>

      <LinkTabs
        label="Time range"
        items={MONEY_RANGES.map((m) => ({ href: `/money/report?range=${m}`, label: MONEY_RANGE_LABELS[m], active: m === range }))}
      />

      {r.empty ? (
        <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">Nothing to report yet. Add what you spend and receive, and this page shows where it goes.</p>
      ) : (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-3">
            <Tile label="Received" value={formatRupiah(r.income)} />
            <Tile
              label="Spent"
              value={formatRupiah(r.expense)}
              sub={diff === null ? undefined : diff === 0 ? "Same as the cycle before" : `${diff > 0 ? "+" : "−"}${formatRupiah(Math.abs(diff))} vs the cycle before`}
            />
            <Tile label="Saved" value={formatRupiah(r.saving)} />
            <Tile label="Kept" value={formatRupiah(r.kept)} sub="received − spent − saved" />
          </section>

          <Card title={r.daily ? "Spending per day" : "Spending per cycle"} note={r.daily ? "Days that have not happened yet are empty." : undefined}>
            <ColumnChart data={columns} max={top} maxLabel={formatRupiahCompact(top)} color="chart-1" ariaLabel={r.daily ? "Spending per day" : "Spending per cycle"} />
            <ChartTable caption="Spending" columns={[r.daily ? "Day" : "Cycle", "Spent"]} rows={columns.map((c) => [c.label, c.value === null ? "–" : c.display])} />
          </Card>

          <Card title="Where it went">
            {r.byCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">No spending in this range.</p>
            ) : (
              <>
                <ul className="space-y-3">
                  {r.byCategory.map((c) => (
                    <li key={c.categoryId ?? "none"} className="space-y-1.5">
                      <div className="flex items-center gap-3">
                        <CategoryIcon name={c.icon} className="size-8 rounded-lg" />
                        <p className="min-w-0 flex-1 truncate font-semibold">{c.name}</p>
                        <p className="shrink-0 text-sm tabular-nums">
                          {formatRupiah(c.spent)} <span className="text-muted-foreground">· {c.percent}%</span>
                        </p>
                      </div>
                      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.max(2, c.percent)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <ChartTable caption="Spending by category" columns={["Category", "Spent", "Share"]} rows={r.byCategory.map((c) => [c.name, formatRupiah(c.spent), `${c.percent}%`])} />
              </>
            )}
          </Card>

          {r.budgets && r.budgets.length > 0 && (
            <Card title="Budgets">
              <ul className="space-y-4">
                {r.budgets.map((b) => (
                  <li key={b.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold">{b.name}</p>
                      <p className={cn("text-sm tabular-nums", b.status === "ok" ? "text-muted-foreground" : "text-streak-text")}>{budgetMessage(b, formatRupiah)}</p>
                    </div>
                    <Meter percent={b.percent} status={b.status} label={`${b.name} budget used`} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
