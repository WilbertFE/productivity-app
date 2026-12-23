"use client";

import { Check, Minus } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { dayInitial, dayLabel, dayNumber } from "@/lib/format-day";
import type { GridState, HabitGrid as Grid } from "@/lib/progress/summary";

const STATE_TEXT: Record<GridState, string> = {
  done: "done",
  partial: "logged, target not met",
  none: "not done",
  off: "not counted",
};

function Cell({ state, label }: { state: GridState; label: string }) {
  const base = "mx-auto flex size-6 items-center justify-center rounded-md border";
  return (
    <span role="img" aria-label={label} title={label} className={`${base} ${CELL_STYLE[state]}`}>
      {state === "done" && <Check className="size-4" strokeWidth={3} aria-hidden />}
      {state === "partial" && <Minus className="size-4" strokeWidth={3} aria-hidden />}
    </span>
  );
}

const CELL_STYLE: Record<GridState, string> = {
  done: "border-success bg-success text-success-foreground",
  partial: "border-streak bg-streak/15 text-streak-text",
  none: "border-border bg-card",
  off: "border-transparent bg-muted/50",
};

/**
 * A spreadsheet of every habit against every day, oldest on the left and today
 * on the right. It opens scrolled to today, and the habit names stay in view.
 */
export function HabitGrid({ grid, today }: { grid: Grid; today: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [grid.days.length]);

  if (grid.rows.length === 0) {
    return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No habits yet. Add some in Settings.</p>;
  }

  return (
    <div className="space-y-3">
      <div ref={scroller} className="overflow-x-auto rounded-xl border" tabIndex={0} aria-label="Habit grid, scrolls sideways">
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-32 border-b border-r bg-card p-2 text-left font-semibold">
                Habit
              </th>
              {grid.days.map((day) => {
                const isToday = day === today;
                return (
                  <th
                    key={day}
                    scope="col"
                    title={dayLabel(day)}
                    className={`min-w-9 border-b px-0.5 py-1.5 text-center text-xs font-medium tabular-nums ${
                      isToday ? "bg-primary/10 text-primary-text" : "text-muted-foreground"
                    } ${dayInitial(day) === "M" ? "border-l" : ""}`}
                  >
                    <span className="block">{dayInitial(day)}</span>
                    <span className={`block ${isToday ? "font-bold" : ""}`}>{dayNumber(day)}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((row) => (
              <tr key={row.habitId}>
                <th scope="row" className="sticky left-0 z-10 max-w-40 truncate border-r border-t bg-card p-2 text-left font-medium">
                  {row.name}
                </th>
                {row.cells.map((state, i) => {
                  const day = grid.days[i];
                  return (
                    <td
                      key={day}
                      className={`border-t py-1.5 ${day === today ? "bg-primary/10" : ""} ${dayInitial(day) === "M" ? "border-l" : ""}`}
                    >
                      <Cell state={state} label={`${row.name}, ${dayLabel(day)}: ${STATE_TEXT[state]}`} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <Cell state="done" label="" /> Done
        </li>
        <li className="flex items-center gap-1.5">
          <Cell state="partial" label="" /> Logged, target not met
        </li>
        <li className="flex items-center gap-1.5">
          <Cell state="none" label="" /> Not done
        </li>
        <li className="flex items-center gap-1.5">
          <Cell state="off" label="" /> Not counted (before you started, or off on a minimum day)
        </li>
      </ul>
      <p className="text-xs text-muted-foreground">
        Weekly and every-few-days habits (gym, video) show the days you logged them.
      </p>
    </div>
  );
}
