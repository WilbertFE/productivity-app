import { moneyNow } from "@/lib/data/money/context";
import { listCategories } from "@/lib/data/money/categories";
import { listGoals } from "@/lib/data/money/goals";
import { listTransactions } from "@/lib/data/money/transactions";
import { listWallets } from "@/lib/data/money/wallets";
import { dayMonth } from "@/lib/format-day";
import { previousCycle } from "@/lib/money/cycle";
import { formatRupiah } from "@/lib/money/format";
import { requireSession } from "@/lib/session";
import { EntryDialog } from "../components/entry-dialog";
import { LinkTabs } from "../components/link-tabs";
import { namesOf } from "../components/names";
import { TransactionList } from "../components/transaction-list";

const KINDS = [
  { value: "all", label: "All" },
  { value: "expense", label: "Spent" },
  { value: "income", label: "Received" },
  { value: "saving", label: "Saved" },
] as const;

export default async function SpendPage({ searchParams }: PageProps<"/money/transactions">) {
  const { userId } = await requireSession();
  const params = await searchParams;
  const { today, settings, cycle } = await moneyNow(userId);
  const showLast = params.when === "last";
  const kind = KINDS.find((k) => k.value === params.kind)?.value ?? "all";
  const shown = showLast ? previousCycle(cycle, settings.cycleStartDay) : cycle;

  const [wallets, categories, goals, transactions] = await Promise.all([
    listWallets(userId),
    listCategories(userId),
    listGoals(userId),
    listTransactions(userId, { from: shown.start, to: shown.end, kind: kind === "all" ? undefined : kind, limit: 500 }),
  ]);
  const active = wallets.filter((w) => !w.archived);
  const total = transactions.filter((t) => t.kind === "expense").reduce((s, t) => s + t.amount, 0);
  const href = (when: string, k: string) => `/money/transactions?when=${when}&kind=${k}`;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Spend</h1>
          <p className="text-muted-foreground">
            {dayMonth(shown.start)} to {dayMonth(shown.end)}
          </p>
        </div>
        <EntryDialog wallets={active} categories={categories} today={today} />
      </header>

      <LinkTabs
        label="Cycle"
        items={[
          { href: href("this", kind), label: "This cycle", active: !showLast },
          { href: href("last", kind), label: "Last cycle", active: showLast },
        ]}
      />
      <LinkTabs label="Type" items={KINDS.map((k) => ({ href: href(showLast ? "last" : "this", k.value), label: k.label, active: kind === k.value }))} />

      {(kind === "all" || kind === "expense") && <p className="text-sm text-muted-foreground tabular-nums">Spent in this view: {formatRupiah(total)}</p>}

      <section className="rounded-2xl border bg-card p-4">
        <TransactionList transactions={transactions} names={namesOf(wallets, categories, goals)} />
      </section>
    </div>
  );
}
