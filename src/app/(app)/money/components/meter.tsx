import type { BudgetStatus } from "@/lib/money/budgets";
import { cn } from "@/lib/utils";

const FILL: Record<BudgetStatus, string> = {
  ok: "bg-success",
  near: "bg-streak",
  // Over is amber too, never red: it is information, not an alarm.
  over: "bg-streak",
};

/** A thin progress bar for budgets and goals. The text next to it says the same in words. */
export function Meter({
  percent,
  status = "ok",
  label,
  className,
}: {
  percent: number;
  status?: BudgetStatus;
  label: string;
  className?: string;
}) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className={cn("h-full rounded-full motion-safe:transition-[width]", FILL[status])} style={{ width: `${value}%` }} />
    </div>
  );
}
