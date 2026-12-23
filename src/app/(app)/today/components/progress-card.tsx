import { Progress } from "@/components/ui/progress";
import { levelFor } from "@/lib/rewards";

/** Daily progress bar plus the XP and level line. */
export function ProgressCard({
  done,
  total,
  xpTotal,
  xpToday,
}: {
  done: number;
  total: number;
  xpTotal: number;
  xpToday: number;
}) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const level = levelFor(xpTotal);

  return (
    <section aria-labelledby="progress-title" className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="progress-title" className="text-lg font-bold">
          Today&apos;s progress
        </h2>
        <p className="font-semibold text-success-text tabular-nums">
          {done} of {total} done
        </p>
      </div>
      <Progress value={percent} aria-label="Daily progress" className="h-5" />
      <p className="text-sm text-muted-foreground">
        Level {level.level} · {xpToday} XP today · {level.toNext} XP to level {level.level + 1}
      </p>
    </section>
  );
}
