import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { StreakBadge } from "@/components/streak-badge";
import type { HabitStreak } from "@/lib/habits/evaluate";
import { levelFor } from "@/lib/rewards";
import { cn } from "@/lib/utils";

/**
 * Daily progress bar (tasks and habits together), plus level, XP and the best
 * current streak. Warm and never scolding: nothing here shows what was missed.
 */
export function ProgressCard({
  done,
  total,
  xpTotal,
  xpToday,
  streak,
}: {
  done: number;
  total: number;
  xpTotal: number;
  xpToday: number;
  streak: HabitStreak | null;
}) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const complete = total > 0 && done >= total;
  const level = levelFor(xpTotal);

  return (
    <section
      aria-labelledby="progress-title"
      className={cn("space-y-3 rounded-2xl border bg-card p-4", complete && "border-2 border-success")}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="progress-title" className="text-lg font-bold">
          Today&apos;s progress
        </h2>
        <p className="font-semibold text-success-text tabular-nums">
          {done} of {total} done
        </p>
      </div>

      <Progress value={percent} aria-label="Daily progress" className="h-5" />

      {complete && (
        <p className="flex items-center gap-2 font-bold text-success-text">
          <Sparkles className="size-5" aria-hidden /> Day complete. Everything you set out to do is done.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="text-sm">
          Level {level.level}
        </Badge>
        <span className="text-sm text-muted-foreground tabular-nums">{xpToday} XP today</span>
        {streak && <StreakBadge count={streak.count} unit={streak.unit} />}
      </div>

      <div className="space-y-1">
        <Progress value={(level.into / level.size) * 100} aria-label="Progress to the next level" className="h-2" />
        <p className="text-xs text-muted-foreground tabular-nums">
          {level.toNext} XP to level {level.level + 1}
        </p>
      </div>
    </section>
  );
}
