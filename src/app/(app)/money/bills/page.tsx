import { CheckCircle2 } from "lucide-react";
import { moneyNow } from "@/lib/data/money/context";
import { listBills } from "@/lib/data/money/bills";
import { listCategories } from "@/lib/data/money/categories";
import { listWallets } from "@/lib/data/money/wallets";
import { dayLabel, dayMonth } from "@/lib/format-day";
import { formatRupiah } from "@/lib/money/format";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { BillDialog, DeleteBillButton, PayBillButton, UndoPaymentButton } from "../components/bill-controls";

export default async function BillsPage() {
  const { userId } = await requireSession();
  const { today, cycle } = await moneyNow(userId);
  const [bills, categories, wallets] = await Promise.all([listBills(userId, cycle, today), listCategories(userId), listWallets(userId)]);
  const activeWallets = wallets.filter((w) => !w.archived);
  const expense = categories.filter((c) => c.kind === "expense" && !c.archived);
  const live = bills.filter((b) => b.active);
  const unpaid = live.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Bills</h1>
          <p className="text-muted-foreground">
            {dayMonth(cycle.start)} to {dayMonth(cycle.end)}
          </p>
        </div>
        <BillDialog categories={expense} wallets={activeWallets} />
      </header>

      {live.length > 0 && (
        <p className="text-sm text-muted-foreground tabular-nums">
          {unpaid === 0 ? "All bills are paid for this cycle." : `${formatRupiah(unpaid)} still to pay this cycle. It is already kept out of your safe-to-spend.`}
        </p>
      )}

      {bills.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">
          No bills yet. Add rent, internet or anything that comes every month, and mark it paid with one tap.
        </p>
      ) : (
        <ul className="space-y-3">
          {bills.map((b) => (
            <li key={b.id} className={cn("space-y-3 rounded-2xl border bg-card p-4", !b.active && "opacity-60")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{b.name}</p>
                  <p className={cn("text-sm", b.late ? "text-streak-text" : "text-muted-foreground")}>
                    {b.paid ? `Paid ${dayLabel(b.paidOn!)}` : `${b.late ? "Was due" : "Due"} ${dayLabel(b.dueDate)}`}
                  </p>
                </div>
                <p className="shrink-0 text-lg font-bold tabular-nums">{formatRupiah(b.paidAmount ?? b.amount)}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {b.paid ? (
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-success-text">
                    <CheckCircle2 className="size-4" aria-hidden /> Paid
                  </p>
                ) : (
                  <PayBillButton billId={b.id} billName={b.name} walletId={b.walletId} wallets={activeWallets} />
                )}
                <div className="flex items-center gap-1">
                  {b.paid && b.paymentId && <UndoPaymentButton paymentId={b.paymentId} billName={b.name} />}
                  <BillDialog categories={expense} wallets={activeWallets} bill={b} />
                  <DeleteBillButton id={b.id} name={b.name} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
