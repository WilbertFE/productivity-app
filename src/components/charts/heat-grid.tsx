"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export interface GridCell {
  key: string;
  /** "in" = a mark, "out" = an empty day, "before" = before you started, "pad" = space to line up the weeks. */
  state: "in" | "out" | "before" | "pad";
  /** What the readout says when you hover or focus the cell. */
  detail: string;
}

/**
 * A calendar grid: one cell per day, a column per week (Monday on top).
 * Filled cells are days you showed up. Empty days are plain, never red.
 */
export function HeatGrid({
  cells,
  ariaLabel,
  filledLabel,
  emptyLabel,
}: {
  cells: GridCell[];
  ariaLabel: string;
  filledLabel: string;
  emptyLabel: string;
}) {
  const [active, setActive] = useState<GridCell | null>(null);

  return (
    <figure className="space-y-2">
      <div className="flex gap-1 overflow-x-auto pb-1">
        <div className="grid grid-rows-7 text-xs text-muted-foreground" aria-hidden>
          {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((d, i) => (
            <span key={i} className="flex h-6 items-center pr-1">
              {d}
            </span>
          ))}
        </div>
        <div role="group" aria-label={ariaLabel} className="grid grid-flow-col grid-rows-7" onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}>
          {cells.map((c) =>
            c.state === "pad" ? (
              <span key={c.key} className="size-6" aria-hidden />
            ) : (
              <button
                key={c.key}
                type="button"
                aria-label={c.detail}
                onPointerEnter={() => setActive(c)}
                onFocus={() => setActive(c)}
                onClick={() => setActive(c)}
                className="grid size-6 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className={cn("size-5 rounded-[4px]", c.state === "out" && "bg-muted", c.state === "before" && "bg-muted/40")}
                  style={c.state === "in" ? { background: "var(--chart-1)" } : undefined}
                />
              </button>
            ),
          )}
        </div>
      </div>

      <p role="status" className="min-h-5 text-sm text-foreground">
        {active ? active.detail : <span className="text-muted-foreground">Hover or tap a day for details.</span>}
      </p>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 rounded-[4px]" style={{ background: "var(--chart-1)" }} />
          {filledLabel}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 rounded-[4px] bg-muted" />
          {emptyLabel}
        </li>
      </ul>
    </figure>
  );
}
