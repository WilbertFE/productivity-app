import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import type { WeekStats } from "@/lib/review/stats";

/** How each active goal moved during this week. */
export function WeekGoals({ goals, reached }: Pick<WeekStats, "goals" | "reached">) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Goals</h2>
        <Link href="/goals" className="text-sm font-semibold text-primary-text underline-offset-4 hover:underline">
          Open goals
        </Link>
      </div>
      {goals.length === 0 && reached.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No active goals. Add one on the Goals page.</p>
      ) : (
        <ul className="space-y-3">
          {reached.map((g) => (
            <li key={g.title} className="font-semibold break-words">
              Reached: {g.title} ({g.target} {g.unit})
            </li>
          ))}
          {goals.map((g) => (
            <li key={g.id} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold break-words">{g.title}</p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {g.current} of {g.target} {g.unit} · {g.percent}%
                </p>
              </div>
              <Progress
                value={g.percent}
                aria-label={`${g.title}: ${g.percent}% done`}
                className="h-2"
                indicatorClassName={g.status === "behind" || g.status === "past_due" ? "bg-streak" : undefined}
              />
              <p className="text-sm text-muted-foreground tabular-nums">
                {g.gained === 0 ? "No change this week." : `${g.gained > 0 ? "+" : "−"}${Math.abs(g.gained)} ${g.unit} this week.`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
