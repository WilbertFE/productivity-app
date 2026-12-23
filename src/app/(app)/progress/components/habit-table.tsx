import { StreakBadge } from "@/components/streak-badge";
import { Progress } from "@/components/ui/progress";
import type { HabitRow } from "@/lib/progress/summary";

const UNIT: Record<HabitRow["kind"], { one: string; many: string }> = {
  daily: { one: "day", many: "days" },
  weekly: { one: "week", many: "weeks" },
  interval: { one: "day on track", many: "days on track" },
};

/** One row per habit: how often it was met in this range, plus streaks. */
export function HabitTable({ rows }: { rows: HabitRow[] }) {
  if (rows.length === 0) {
    return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No habits yet. Add some in Settings.</p>;
  }
  return (
    <ul className="divide-y">
      {rows.map((r) => {
        const pct = r.rate === null ? 0 : Math.round(r.rate * 100);
        const unit = UNIT[r.kind];
        return (
          <li key={r.habitId} className="space-y-2 py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{r.name}</p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {r.rate === null ? "nothing to judge yet" : `${pct}% · ${r.done} of ${r.of} ${r.of === 1 ? unit.one : unit.many}`}
              </p>
            </div>
            <Progress value={pct} aria-label={`${r.name}: ${pct}% met`} className="h-2" />
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <StreakBadge count={r.streak.count} unit={r.streak.unit} />
              {r.best > 0 && (
                <span className="tabular-nums">
                  Best {r.best} {r.kind === "weekly" ? (r.best === 1 ? "week" : "weeks") : r.best === 1 ? "day" : "days"}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
