import { Flame } from "lucide-react";

/** Amber streak chip. Hidden at zero so nobody is shown an empty "0". */
export function StreakBadge({ count, unit }: { count: number; unit: "day" | "week" }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-streak/15 px-2.5 py-1 text-sm font-bold text-streak-text tabular-nums">
      <Flame className="size-4 text-streak" aria-hidden />
      {count} {unit}
      {count === 1 ? "" : "s"}
    </span>
  );
}
