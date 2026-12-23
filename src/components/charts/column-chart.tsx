"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export interface ColumnDatum {
  key: string;
  /** Full label, used in the tooltip and table: "Mon 14 Dec". */
  label: string;
  /** Short axis label: "M" or "14". */
  shortLabel: string;
  /** null = nothing to show for this one (for example a day before you started). */
  value: number | null;
  /** The value as text: "3 tasks", "80%". */
  display: string;
}

/**
 * Columns from one baseline: thin (24px at most), 4px rounded tops, 2px gaps.
 * Hover or focus a column for its value. The marks carry the colour; the text
 * stays in the text colours.
 */
export function ColumnChart({
  data,
  max,
  color,
  ariaLabel,
  maxLabel,
}: {
  data: ColumnDatum[];
  /** Top of the scale. */
  max: number;
  /** A chart colour token, e.g. "chart-2". */
  color: `chart-${1 | 2 | 3 | 4 | 5}`;
  ariaLabel: string;
  /** Label for the top gridline, e.g. "5" or "100%". */
  maxLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const n = data.length;
  const current = active === null ? null : data[active];
  const tabbable = n <= 31;
  const labelEvery = n <= 14 ? 1 : 0;

  return (
    <figure className="space-y-1">
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="relative h-40 min-w-4 text-xs whitespace-nowrap text-muted-foreground tabular-nums" aria-hidden>
          {/* In-flow and invisible, so the column is as wide as the longest label. */}
          <span className="invisible block h-0">{maxLabel}</span>
          <span className="absolute top-0 right-0 -translate-y-1/2">{maxLabel}</span>
          <span className="absolute right-0 bottom-0 translate-y-1/2">0</span>
        </div>

        <div
          className="relative"
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
        >
          <div role="group" aria-label={ariaLabel} className="relative flex h-40 items-end gap-[2px]">
            {/* hairline grid: top, middle, baseline */}
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-border" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-border/60" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-border" />

            {data.map((d, i) => {
              const pct = d.value === null ? 0 : Math.max(0, Math.min(1, d.value / max)) * 100;
              return (
                <div
                  key={d.key}
                  tabIndex={tabbable ? 0 : -1}
                  aria-label={`${d.label}: ${d.display}`}
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  className="relative z-10 flex h-full min-w-0 flex-1 items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {d.value !== null && d.value > 0 && (
                    <div
                      className={cn("w-full max-w-6 rounded-t-[4px] transition-opacity", active !== null && active !== i && "opacity-60")}
                      style={{ height: `${pct}%`, background: `var(--${color})` }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {current && (
            <div
              role="status"
              className="pointer-events-none absolute -top-12 z-20 -translate-x-1/2 rounded-lg border bg-popover px-3 py-1.5 text-center text-sm whitespace-nowrap shadow-sm"
              style={{ left: `clamp(3.5rem, ${((active! + 0.5) / n) * 100}%, calc(100% - 3.5rem))` }}
            >
              <div className="font-bold text-foreground tabular-nums">{current.display}</div>
              <div className="text-xs text-muted-foreground">{current.label}</div>
            </div>
          )}

          <div className="mt-1 flex h-5 text-xs text-muted-foreground" aria-hidden>
            {labelEvery === 1 ? (
              data.map((d) => (
                <span key={d.key} className="flex-1 text-center">
                  {d.shortLabel}
                </span>
              ))
            ) : (
              <div className="flex w-full justify-between">
                <span>{data[0]?.shortLabel}</span>
                <span>{data[Math.floor(n / 2)]?.shortLabel}</span>
                <span>{data[n - 1]?.shortLabel}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </figure>
  );
}
