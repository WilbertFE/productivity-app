import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { HabitControls } from "@/components/habit-controls";
import { StreakBadge } from "@/components/streak-badge";
import { describeTarget } from "@/lib/habits/describe";
import type { HabitCardData } from "@/lib/habits/board";
import { cn } from "@/lib/utils";

export function HabitCard({ data, minimumDay }: { data: HabitCardData; minimumDay: boolean }) {
  const { habit, status, streak, countsToday } = data;
  const optional = minimumDay && !countsToday && habit.type !== "weekly_count" && habit.type !== "interval";

  return (
    <article className={cn("space-y-3 rounded-2xl border bg-card p-4", optional && "opacity-70")} aria-label={habit.name}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg leading-tight font-bold">
            <span className="break-words">{habit.name}</span>
            {status.done && <CheckCircle2 className="size-5 shrink-0 text-success-text" aria-label="Done" />}
          </h2>
          <p className="text-sm text-muted-foreground">{describeTarget(habit)}</p>
        </div>
        <StreakBadge count={streak.count} unit={streak.unit} />
      </header>

      {optional && <Badge variant="secondary">Optional on a minimum day</Badge>}

      <div className="space-y-1.5">
        <Progress value={status.progress * 100} className="h-3" aria-label={`${habit.name} progress`} />
        <p className="text-sm font-semibold tabular-nums">{status.label}</p>
        {status.detail && <p className="text-sm text-muted-foreground">{status.detail}</p>}
      </div>

      <HabitControls data={data} />
    </article>
  );
}
