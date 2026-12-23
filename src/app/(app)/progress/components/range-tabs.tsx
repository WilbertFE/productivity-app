import Link from "next/link";
import { RANGES, RANGE_LABELS, type Range } from "@/lib/progress/ranges";
import { cn } from "@/lib/utils";

/** Week / Month / 3 months / All time. Plain links, so each range is a real URL. */
export function RangeTabs({ active }: { active: Range }) {
  return (
    <nav aria-label="Time range" className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1">
      {RANGES.map((range) => (
        <Link
          key={range}
          href={`/progress?range=${range}`}
          aria-current={range === active ? "page" : undefined}
          className={cn(
            "flex h-10 items-center justify-center rounded-lg px-2 text-sm font-semibold transition-colors",
            range === active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {RANGE_LABELS[range]}
        </Link>
      ))}
    </nav>
  );
}
