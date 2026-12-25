import { Clock } from "lucide-react";
import { formatMinutes } from "@/lib/habits/describe";

/** Today's study time from the timer. */
export function FocusTotal({ minutes }: { minutes: number }) {
  return (
    <p className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-4">
      <span className="flex items-center gap-2 font-semibold">
        <Clock className="size-5 text-primary-text" aria-hidden /> Focus time today
      </span>
      <span className="text-2xl font-bold tabular-nums">{formatMinutes(minutes)}</span>
    </p>
  );
}
