"use client";

import { ArrowLeftRight, PiggyBank, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { dayLabel } from "@/lib/format-day";
import { formatRupiah } from "@/lib/money/format";
import type { Category, Transaction } from "@/lib/money/types";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./category-icon";

interface Names {
  wallets: Record<string, string>;
  categories: Record<string, Category>;
  goals: Record<string, string>;
}

function describe(t: Transaction, n: Names) {
  const wallet = n.wallets[t.walletId] ?? "Wallet";
  if (t.kind === "transfer") {
    return { title: t.note || "Moved between wallets", sub: `${wallet} to ${n.wallets[t.toWalletId ?? ""] ?? "wallet"}`, icon: null };
  }
  if (t.kind === "saving") {
    return { title: t.note || `Saved for ${n.goals[t.goalId ?? ""] ?? "a goal"}`, sub: wallet, icon: null };
  }
  const cat = t.categoryId ? n.categories[t.categoryId] : undefined;
  return { title: t.note || cat?.name || (t.kind === "income" ? "Income" : "Spending"), sub: [cat?.name, wallet].filter(Boolean).join(" · "), icon: cat?.icon ?? "circle" };
}

function Row({ t, n }: { t: Transaction; n: Names }) {
  const { run, pending } = useMutate();
  const d = describe(t, n);
  const sign = t.kind === "income" ? "+" : t.kind === "expense" || t.kind === "saving" ? "−" : "";
  return (
    <li className="flex items-center gap-3 py-3">
      {d.icon ? (
        <CategoryIcon name={d.icon} />
      ) : (
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
          {t.kind === "saving" ? <PiggyBank className="size-5" /> : <ArrowLeftRight className="size-5" />}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{d.title}</p>
        <p className="truncate text-sm text-muted-foreground">{d.sub}</p>
      </div>
      <p className={cn("shrink-0 font-bold tabular-nums", t.kind === "income" && "text-success-text")}>
        <span className="sr-only">{t.kind === "income" ? "received " : t.kind === "transfer" ? "moved " : "spent "}</span>
        {sign}
        {formatRupiah(t.amount)}
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${d.title}`} disabled={pending}>
            <Trash2 aria-hidden />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
            <AlertDialogDescription>
              {d.title}, {formatRupiah(t.amount)}. Your wallet balance goes back to what it was before.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => api(`/api/money/transactions/${t.id}`, { method: "DELETE" }))}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

/** Entries grouped by day, newest first. `compact` drops the day headings (for the overview). */
export function TransactionList({
  transactions,
  names,
  compact,
}: {
  transactions: Transaction[];
  names: Names;
  compact?: boolean;
}) {
  if (transactions.length === 0) {
    return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Nothing here yet.</p>;
  }
  if (compact) {
    return (
      <ul className="divide-y">
        {transactions.map((t) => (
          <Row key={t.id} t={t} n={names} />
        ))}
      </ul>
    );
  }
  const groups = new Map<string, Transaction[]>();
  for (const t of transactions) groups.set(t.day, [...(groups.get(t.day) ?? []), t]);
  return (
    <div className="space-y-5">
      {[...groups.entries()].map(([day, list]) => (
        <section key={day} aria-label={dayLabel(day)}>
          <h3 className="text-sm font-semibold text-muted-foreground">{dayLabel(day)}</h3>
          <ul className="divide-y">
            {list.map((t) => (
              <Row key={t.id} t={t} n={names} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
