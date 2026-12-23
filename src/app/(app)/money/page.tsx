import Link from "next/link";
import { BarChart3, CalendarClock, Settings2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moneyNow } from "@/lib/data/money/context";
import { loadOverview } from "@/lib/data/money/overview";
import { dayLabel, dayMonth } from "@/lib/format-day";
import { budgetMessage } from "@/lib/money/budgets";
import { formatRupiah } from "@/lib/money/format";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { EntryDialog } from "./components/entry-dialog";
import { Meter } from "./components/meter";
import { namesOf } from "./components/names";
import { TransactionList } from "./components/transaction-list";
import { WalletDialog } from "./components/wallet-dialog";

function Section({ title, href, linkLabel, children }: { title: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm font-semibold text-primary-text hover:underline">
            {linkLabel ?? "See all"}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export default async function MoneyPage() {
  const { userId } = await requireSession();
  const { today } = await moneyNow(userId);
  const o = await loadOverview(userId, today);
  const activeWallets = o.wallets.filter((w) => !w.archived);
  const categoryNames = o.categories;
  const names = namesOf(o.wallets, categoryNames, o.goals);
  const catById = new Map(categoryNames.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Money</h1>
          <p className="text-muted-foreground">
            {dayMonth(o.cycle.start)} to {dayMonth(o.cycle.end)} · {o.daysLeft} {o.daysLeft === 1 ? "day" : "days"} left
          </p>
        </div>
        <nav aria-label="More money pages" className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/money/report">
              <BarChart3 aria-hidden /> Report
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/money/settings">
              <Settings2 aria-hidden /> Settings
            </Link>
          </Button>
        </nav>
      </header>

      {activeWallets.length === 0 ? (
        <section className="space-y-3 rounded-2xl border border-dashed p-6">
          <h2 className="text-lg font-bold">Start with one wallet</h2>
          <p className="text-muted-foreground">
            Add where your money is now (cash, a bank account, an e-wallet). Then log what you spend and the app tells you what is safe to spend each day.
          </p>
          <WalletDialog
            trigger={
              <Button>
                <Wallet aria-hidden /> Add your first wallet
              </Button>
            }
          />
        </section>
      ) : (
        <>
          <section aria-label="Safe to spend today" className="space-y-4 rounded-2xl border bg-card p-5">
            {o.safe.tight ? (
              <>
                <p className="text-sm font-semibold text-muted-foreground">This cycle is tight</p>
                <p className="text-3xl font-bold tracking-tight">Bills come first</p>
                <p className="text-muted-foreground">
                  The bills still to pay ({formatRupiah(o.unpaidBills)}) are {formatRupiah(o.safe.shortBy)} more than what is in your wallets. That is okay to know. Pay what you can,
                  and keep other spending small until the next allowance.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-muted-foreground">Safe to spend today</p>
                <p className="text-4xl font-bold tracking-tight tabular-nums">{formatRupiah(Math.max(0, o.safe.leftToday))}</p>
                <p className={cn("tabular-nums", o.safe.leftToday < 0 ? "text-streak-text" : "text-muted-foreground")}>
                  {o.safe.leftToday < 0
                    ? `${formatRupiah(-o.safe.leftToday)} over today's ${formatRupiah(o.safe.perDay)}. Tomorrow starts fresh.`
                    : `${formatRupiah(o.spentToday)} spent so far, out of ${formatRupiah(o.safe.perDay)} for today.`}
                </p>
                <p className="text-sm text-muted-foreground">
                  After {formatRupiah(o.unpaidBills)} of bills still to pay, spread over {o.daysLeft} {o.daysLeft === 1 ? "day" : "days"}. A guide, not a rule.
                </p>
              </>
            )}
            <EntryDialog wallets={activeWallets} categories={o.categories} today={today} />
          </section>

          <Section title="Wallets">
            <div className="flex items-baseline justify-between">
              <p className="text-sm text-muted-foreground">In all wallets</p>
              <p className="text-xl font-bold tabular-nums">{formatRupiah(o.totalBalance)}</p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-3">
              {activeWallets.map((w) => (
                <li key={w.id} className="rounded-xl bg-muted p-3">
                  <p className="text-sm text-muted-foreground">{w.name}</p>
                  <p className={cn("font-bold tabular-nums", w.balance < 0 && "text-streak-text")}>{formatRupiah(w.balance)}</p>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground tabular-nums">
              This cycle: {formatRupiah(o.cycleIncome)} in, {formatRupiah(o.cycleSpent)} spent, {formatRupiah(o.cycleSaved)} saved.
            </p>
          </Section>

          {o.bills.length > 0 && (
            <Section title="Bills to pay" href="/money/bills">
              <ul className="divide-y">
                {o.bills.slice(0, 3).map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <CalendarClock className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{b.name}</p>
                        <p className={cn("text-sm", b.late ? "text-streak-text" : "text-muted-foreground")}>
                          {b.late ? "Was due" : "Due"} {dayLabel(b.dueDate)}
                        </p>
                      </div>
                    </div>
                    <p className="font-bold tabular-nums">{formatRupiah(b.amount)}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {o.budgets.length > 0 && (
            <Section title="Budgets" href="/money/budgets">
              <ul className="space-y-4">
                {o.budgets.slice(0, 4).map((b) => {
                  const c = catById.get(b.categoryId);
                  return (
                    <li key={b.id} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold">{c?.name ?? "Category"}</p>
                        <p className={cn("text-sm tabular-nums", b.status === "ok" ? "text-muted-foreground" : "text-streak-text")}>{budgetMessage(b, formatRupiah)}</p>
                      </div>
                      <Meter percent={b.percent} status={b.status} label={`${c?.name ?? "Category"} budget used`} />
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {o.goals.length > 0 && (
            <Section title="Saving for" href="/money/goals">
              <ul className="space-y-4">
                {o.goals.slice(0, 2).map((g) => (
                  <li key={g.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold">{g.name}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {formatRupiah(g.saved)} of {formatRupiah(g.targetAmount)}
                      </p>
                    </div>
                    <Meter percent={g.percent} label={`${g.name} saved`} />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Latest" href="/money/transactions">
            <TransactionList transactions={o.recent} names={names} compact />
          </Section>
        </>
      )}
    </div>
  );
}
