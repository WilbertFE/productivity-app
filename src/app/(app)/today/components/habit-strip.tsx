"use client";

import Link from "next/link";
import { Check, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useHabitLog } from "@/hooks/use-habit-log";
import type { HabitCardData } from "@/lib/habits/board";
import type { Targets } from "@/lib/habits/types";
import { cn } from "@/lib/utils";

function QuickCard({ data }: { data: HabitCardData }) {
  const { habit, status } = data;
  const { log, undo, canUndo, pending } = useHabitLog(data);

  // One tap where the habit allows it; the rest open the habits page.
  let action: React.ReactNode;
  if (habit.type === "check") {
    action = canUndo ? (
      <Button type="button" size="xs" variant="ghost" disabled={pending} onClick={undo}>
        Undo
      </Button>
    ) : (
      <Button type="button" size="sm" variant="success" disabled={pending} onClick={() => log()}>
        <Check aria-hidden /> Done
      </Button>
    );
  } else if (habit.type === "quantity") {
    const unit = (habit.target as Targets["quantity"]).unit ?? "ml";
    action = (
      <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => log({ value: 250 })}>
        <Plus aria-hidden /> 250 {unit}
      </Button>
    );
  } else if (habit.type === "duration") {
    action = (
      <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => log({ value: 15 })}>
        <Plus aria-hidden /> 15 min
      </Button>
    );
  } else {
    action = (
      <Button asChild size="sm" variant="outline">
        <Link href="/habits">Open</Link>
      </Button>
    );
  }

  return (
    <li
      className={cn(
        "flex w-44 shrink-0 snap-start flex-col justify-between gap-3 rounded-xl border bg-card p-3",
        status.done && "border-success",
      )}
    >
      <div className="space-y-1">
        <p className="font-semibold break-words">{habit.name}</p>
        <p className="text-xs text-muted-foreground tabular-nums">{status.label}</p>
        <Progress value={status.progress * 100} className="h-2" aria-label={`${habit.name} progress`} />
      </div>
      {action}
    </li>
  );
}

/** A compact, scrollable row of today's habits. Full controls live on the Habits page. */
export function HabitStrip({ cards, done, total }: { cards: HabitCardData[]; done: number; total: number }) {
  const shown = cards.filter((c) => c.countsToday);
  if (shown.length === 0) return null;

  return (
    <section aria-labelledby="habit-strip-title" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 id="habit-strip-title" className="text-lg font-bold">
          Habits{" "}
          <span className="text-sm font-semibold text-muted-foreground tabular-nums">
            {done} of {total}
          </span>
        </h2>
        <Link href="/habits" className="flex items-center text-sm font-semibold text-primary-text">
          All habits <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {shown.map((c) => (
          <QuickCard key={c.habit.id} data={c} />
        ))}
      </ul>
    </section>
  );
}
