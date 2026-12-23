import { Trophy } from "lucide-react";
import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { dayLabel } from "@/lib/format-day";
import type { GoalView } from "@/lib/goals/view";

/** A slim look at goals: how the active ones are going, and what was reached in this period. */
export function GoalsProgress({ goals, from, to }: { goals: GoalView[]; from: string; to: string }) {
  const active = goals.filter((g) => g.status === "active");
  const reached = goals.filter((g) => g.status === "achieved" && g.achievedAt && g.achievedAt.slice(0, 10) >= from && g.achievedAt.slice(0, 10) <= to);

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Goals</h2>
        <Link href="/goals" className="text-sm font-semibold text-primary-text underline-offset-4 hover:underline">
          Open goals
        </Link>
      </div>
      {active.length === 0 && reached.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No goals yet. Add one on the Goals page.</p>
      ) : (
        <>
          {active.length > 0 && (
            <ul className="space-y-3">
              {active.map((g) => (
                <li key={g.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold break-words">{g.title}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {g.current} of {g.targetValue} {g.metricUnit} · {g.progress.percent}%
                    </p>
                  </div>
                  <Progress
                    value={g.progress.percent}
                    aria-label={`${g.title}: ${g.progress.percent}% done`}
                    className="h-2"
                    indicatorClassName={g.progress.status === "behind" || g.progress.status === "past_due" ? "bg-streak" : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
          {reached.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold">Reached in this period</h3>
              <ul className="space-y-1">
                {reached.map((g) => (
                  <li key={g.id} className="flex items-start gap-2 text-sm">
                    <Trophy className="mt-0.5 size-4 shrink-0 text-success-text" aria-hidden />
                    <span className="break-words">
                      {g.title} <span className="text-muted-foreground">· {dayLabel(g.achievedAt!.slice(0, 10))}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
