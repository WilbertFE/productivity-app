import { Archive, CalendarClock, Hourglass, Zap, type LucideIcon } from "lucide-react";
import { QUADRANTS, QUADRANT_INFO, sortGoals, type Quadrant } from "@/lib/goals/matrix";
import type { GoalView } from "@/lib/goals/view";
import { cn } from "@/lib/utils";
import { GoalCard } from "./goal-card";

const STYLE: Record<Quadrant, { icon: LucideIcon; title: string; box: string }> = {
  do: { icon: Zap, title: "text-primary-text", box: "border-primary/40 bg-primary/5" },
  schedule: { icon: CalendarClock, title: "text-success-text", box: "border-success/40 bg-success/5" },
  limit: { icon: Hourglass, title: "text-streak-text", box: "border-streak/40 bg-streak/5" },
  drop: { icon: Archive, title: "text-muted-foreground", box: "border-border bg-muted/40" },
};

/** The Eisenhower matrix: four boxes, important goals on top, urgent ones on the left. */
export function MatrixGrid({
  goals,
  today,
  titleOf,
  onEdit,
  onLog,
}: {
  goals: GoalView[];
  today: string;
  titleOf: (id: string | null) => string | null;
  onEdit: (goal: GoalView) => void;
  onLog: (goal: GoalView) => void;
}) {
  const sorted = sortGoals(goals.map((g) => ({ ...g, remainingPerDay: g.progress.remainingPerDay })), today);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {QUADRANTS.map((q) => {
        const { icon: Icon, title, box } = STYLE[q];
        const items = sorted.filter((g) => g.quadrant === q);
        return (
          <section key={q} aria-labelledby={`quadrant-${q}`} className={cn("space-y-3 rounded-2xl border p-3", box)}>
            <header>
              <h2 id={`quadrant-${q}`} className={cn("flex items-center gap-2 text-lg font-bold", title)}>
                <Icon className="size-5" aria-hidden /> {QUADRANT_INFO[q].label}
                <span className="ml-auto text-sm font-semibold tabular-nums">{items.length}</span>
              </h2>
              <p className="text-sm text-muted-foreground">{QUADRANT_INFO[q].hint}</p>
            </header>
            {items.length > 0 ? (
              <ul className="space-y-3">
                {items.map((g) => (
                  <GoalCard key={g.id} goal={g} parentTitle={titleOf(g.parentId)} onEdit={onEdit} onLog={onLog} />
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">Nothing here.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
