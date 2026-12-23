"use client";

import { CheckCircle2, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, Trophy, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { dayLabel } from "@/lib/format-day";
import type { GoalView } from "@/lib/goals/view";
import { cn } from "@/lib/utils";

/** One goal: how far it is, what pace is needed, and what you can do with it. */
export function GoalCard({
  goal,
  parentTitle,
  onEdit,
  onLog,
}: {
  goal: GoalView;
  parentTitle?: string | null;
  onEdit: (goal: GoalView) => void;
  onLog: (goal: GoalView) => void;
}) {
  const { run, pending } = useMutate();
  const active = goal.status === "active";
  const behind = goal.progress.status === "behind" || goal.progress.status === "past_due";

  const setStatus = (status: "active" | "achieved" | "dropped", label?: string) =>
    run(() => api(`/api/goals/${goal.id}`, { method: "PATCH", body: { status } }), label);

  return (
    <li className={cn("space-y-3 rounded-xl border bg-card p-3", !active && "opacity-75")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={goal.level === "monthly" ? "border-primary-text text-primary-text" : undefined}>
              {goal.level === "monthly" ? "Monthly" : "Weekly step"}
            </Badge>
            {goal.status === "achieved" && (
              <span className="flex items-center gap-1 text-xs font-semibold text-success-text">
                <Trophy className="size-3.5" aria-hidden /> Achieved
              </span>
            )}
            {goal.status === "dropped" && <span className="text-xs font-semibold text-muted-foreground">Dropped</span>}
          </div>
          <p className="font-semibold break-words">{goal.title}</p>
          {parentTitle && <p className="text-xs text-muted-foreground break-words">Toward: {parentTitle}</p>}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Options for ${goal.title}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem className="h-10" onSelect={() => onEdit(goal)}>
              <Pencil /> Edit
            </DropdownMenuItem>
            {active ? (
              <>
                <DropdownMenuItem className="h-10" onSelect={() => setStatus("achieved", "Goal reached")}>
                  <CheckCircle2 /> Mark as achieved
                </DropdownMenuItem>
                <DropdownMenuItem className="h-10" onSelect={() => setStatus("dropped")}>
                  <XCircle /> Drop this goal
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem className="h-10" onSelect={() => setStatus("active")}>
                <RotateCcw /> Make active again
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="h-10 text-destructive focus:text-destructive"
              onSelect={() => run(() => api(`/api/goals/${goal.id}`, { method: "DELETE" }))}
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="space-y-1.5">
        <Progress
          value={goal.progress.percent}
          aria-label={`${goal.title}: ${goal.progress.percent}% done`}
          className="h-2.5"
          indicatorClassName={behind && active ? "bg-streak" : undefined}
        />
        <p className="flex flex-wrap justify-between gap-x-3 text-sm tabular-nums">
          <span className="font-semibold">
            {goal.current} of {goal.targetValue} {goal.metricUnit}
          </span>
          <span className="text-muted-foreground">{goal.progress.percent}%</span>
        </p>
      </div>

      <div className="space-y-0.5 text-sm text-muted-foreground">
        <p>Due {dayLabel(goal.deadline)}</p>
        {active && <p className={cn(behind && "text-streak-text")}>{goal.paceNote}</p>}
        {active && <p>{goal.urgencyNote}</p>}
      </div>

      {active && (
        <Button type="button" variant="secondary" className="w-full" disabled={pending} onClick={() => onLog(goal)}>
          <Plus aria-hidden /> Log progress
        </Button>
      )}
    </li>
  );
}
