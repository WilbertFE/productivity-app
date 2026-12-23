import { CheckCircle2 } from "lucide-react";
import { listDebts } from "@/lib/data/money/debts";
import { listGoals } from "@/lib/data/money/goals";
import { listWallets } from "@/lib/data/money/wallets";
import { dayLabel } from "@/lib/format-day";
import { formatRupiah } from "@/lib/money/format";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { DebtDialog, DebtPaymentDialog, DeleteDebtButton, UndoDebtPaymentButton } from "../components/debt-controls";
import { ArchiveGoalButton, ContributeDialog, DeleteGoalButton, GoalDialog } from "../components/goal-controls";
import { LinkTabs } from "../components/link-tabs";
import { Meter } from "../components/meter";

export default async function GoalsPage({ searchParams }: PageProps<"/money/goals">) {
  const { userId } = await requireSession();
  const { tab } = await searchParams;
  const debtsTab = tab === "debts";
  const wallets = (await listWallets(userId)).filter((w) => !w.archived);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Goals and debts</h1>
        {debtsTab ? <DebtDialog /> : <GoalDialog />}
      </header>
      <LinkTabs
        label="Goals or debts"
        items={[
          { href: "/money/goals", label: "Savings goals", active: !debtsTab },
          { href: "/money/goals?tab=debts", label: "Debts", active: debtsTab },
        ]}
      />
      {debtsTab ? <Debts userId={userId} /> : <Goals userId={userId} wallets={wallets} />}
    </div>
  );
}

async function Goals({ userId, wallets }: { userId: string; wallets: { id: string; name: string }[] }) {
  const goals = await listGoals(userId);
  if (goals.length === 0) {
    return <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">No goals yet. Pick something you want (a laptop, a trip, an emergency fund) and put money aside a little at a time.</p>;
  }
  return (
    <ul className="space-y-3">
      {goals.map((g) => (
        <li key={g.id} className={cn("space-y-3 rounded-2xl border bg-card p-4", g.archived && "opacity-60")}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-semibold">{g.name}</p>
              <p className="text-sm text-muted-foreground">{g.deadline ? `By ${dayLabel(g.deadline)}` : "No deadline"}{g.archived ? " · archived" : ""}</p>
            </div>
            <p className="shrink-0 text-lg font-bold tabular-nums">{g.percent}%</p>
          </div>
          <Meter percent={g.percent} label={`${g.name} saved`} />
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatRupiah(g.saved)} of {formatRupiah(g.targetAmount)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {g.reached ? (
              <p className="flex items-center gap-1.5 text-sm font-semibold text-success-text">
                <CheckCircle2 className="size-4" aria-hidden /> Goal reached
              </p>
            ) : g.archived ? (
              <span />
            ) : (
              <ContributeDialog goalId={g.id} goalName={g.name} wallets={wallets} />
            )}
            <div className="flex items-center gap-1">
              <ArchiveGoalButton id={g.id} name={g.name} archived={g.archived} />
              <DeleteGoalButton id={g.id} name={g.name} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Debts({ userId }: { userId: string }) {
  const debts = await listDebts(userId);
  if (debts.length === 0) {
    return <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">No debts. If you borrow from a friend, or lend to one, note it here so it does not get forgotten.</p>;
  }
  const owe = debts.filter((d) => d.direction === "i_owe" && !d.settled).reduce((s, d) => s + d.remaining, 0);
  const owed = debts.filter((d) => d.direction === "owed_to_me" && !d.settled).reduce((s, d) => s + d.remaining, 0);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground tabular-nums">
        You owe {formatRupiah(owe)}. Owed to you: {formatRupiah(owed)}.
      </p>
      <ul className="space-y-3">
        {debts.map((d) => (
          <li key={d.id} className={cn("space-y-3 rounded-2xl border bg-card p-4", d.settled && "opacity-70")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {d.direction === "i_owe" ? "I owe" : "Owed to me by"} {d.person}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[d.note, d.dueDate ? `Due ${dayLabel(d.dueDate)}` : null].filter(Boolean).join(" · ") || "No details"}
                </p>
              </div>
              <p className="shrink-0 text-lg font-bold tabular-nums">{formatRupiah(d.settled ? d.amount : d.remaining)}</p>
            </div>
            {d.paid > 0 && <Meter percent={Math.round((d.paid / d.amount) * 100)} label={`Paid back of ${d.person}`} />}
            {d.payments.length > 0 && (
              <ul className="space-y-1 text-sm text-muted-foreground">
                {d.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 tabular-nums">
                    <span>
                      {formatRupiah(p.amount)} on {dayLabel(p.day)}
                    </span>
                    <UndoDebtPaymentButton debtId={d.id} paymentId={p.id} />
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {d.settled ? (
                <p className="flex items-center gap-1.5 text-sm font-semibold text-success-text">
                  <CheckCircle2 className="size-4" aria-hidden /> Settled
                </p>
              ) : (
                <DebtPaymentDialog debtId={d.id} person={d.person} remaining={d.remaining} direction={d.direction} />
              )}
              <DeleteDebtButton id={d.id} person={d.person} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
