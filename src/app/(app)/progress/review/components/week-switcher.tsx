import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { dayMonth } from "@/lib/format-day";
import type { WeekRange } from "@/lib/review/week";

/** Step to the week before or after. The newest week is the current one. */
export function WeekSwitcher({ range }: { range: WeekRange }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button asChild variant="outline" size="icon" className="size-11 rounded-xl">
        <Link href={`/progress/review?week=${range.previousStart}`} aria-label="Previous week">
          <ChevronLeft />
        </Link>
      </Button>
      <div className="text-center">
        <p className="font-bold tabular-nums">
          {dayMonth(range.start)} to {dayMonth(range.to)}
        </p>
        <p className="text-sm text-muted-foreground">{range.partial ? `This week so far (${range.days} ${range.days === 1 ? "day" : "days"})` : "Full week"}</p>
      </div>
      {range.nextStart ? (
        <Button asChild variant="outline" size="icon" className="size-11 rounded-xl">
          <Link href={`/progress/review?week=${range.nextStart}`} aria-label="Next week">
            <ChevronRight />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="icon" className="size-11 rounded-xl" disabled aria-label="Next week (none yet)">
          <ChevronRight />
        </Button>
      )}
    </div>
  );
}
