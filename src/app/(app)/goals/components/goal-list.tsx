import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GoalView } from "@/lib/goals/view";
import { GoalCard } from "./goal-card";

/** Monthly goals, each with the weekly steps that belong to it nested underneath. */
export function GoalList({
  monthly,
  weekly,
  titleOf,
  onEdit,
  onLog,
  onAddWeekly,
}: {
  monthly: GoalView[];
  weekly: GoalView[];
  titleOf: (id: string | null) => string | null;
  onEdit: (goal: GoalView) => void;
  onLog: (goal: GoalView) => void;
  onAddWeekly: (parent: GoalView) => void;
}) {
  const monthlyIds = new Set(monthly.map((m) => m.id));
  const loose = weekly.filter((w) => !w.parentId || !monthlyIds.has(w.parentId));
  return (
    <div className="space-y-6">
      {monthly.map((m) => {
        const steps = weekly.filter((w) => w.parentId === m.id);
        return (
          <section key={m.id} aria-label={m.title} className="space-y-3">
            <ul>
              <GoalCard goal={m} onEdit={onEdit} onLog={onLog} />
            </ul>
            <div className="ml-3 space-y-3 border-l-2 pl-3">
              {steps.length > 0 && (
                <ul className="space-y-3">
                  {steps.map((w) => (
                    <GoalCard key={w.id} goal={w} onEdit={onEdit} onLog={onLog} />
                  ))}
                </ul>
              )}
              <Button type="button" variant="outline" onClick={() => onAddWeekly(m)}>
                <Plus aria-hidden /> Add a weekly step
              </Button>
            </div>
          </section>
        );
      })}
      {loose.length > 0 && (
        <section aria-label="Other weekly steps" className="space-y-3">
          <h2 className="text-lg font-bold">Other weekly steps</h2>
          <ul className="space-y-3">
            {loose.map((w) => (
              <GoalCard key={w.id} goal={w} parentTitle={titleOf(w.parentId)} onEdit={onEdit} onLog={onLog} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
