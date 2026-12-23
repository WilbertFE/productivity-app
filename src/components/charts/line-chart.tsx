"use client";

import { useState } from "react";

export interface LineSeries {
  key: string;
  name: string;
  color: `chart-${1 | 2 | 3 | 4 | 5}`;
  /** One value per label; null = no value that day (the line breaks there). */
  values: (number | null)[];
}

const W = 640;
const H = 220;
const M = { left: 24, right: 12, top: 12, bottom: 24 };

/**
 * Lines on one shared axis (never two). 2px lines, 8px end dots with a surface
 * ring, hairline grid. A crosshair snaps to the nearest day; arrow keys move it.
 */
export function LineChart({
  labels,
  shortLabels,
  series,
  yMin,
  yMax,
  ariaLabel,
  format = (v) => String(v),
}: {
  labels: string[];
  shortLabels: string[];
  series: LineSeries[];
  yMin: number;
  yMax: number;
  ariaLabel: string;
  format?: (v: number) => string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => M.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;
  const ticks = Array.from({ length: yMax - yMin + 1 }, (_, i) => yMin + i);
  const showAllDots = n <= 14;

  /** Consecutive non-null values become one path; a gap starts a new one. */
  const segments = (values: (number | null)[]) => {
    const out: { i: number; v: number }[][] = [];
    let run: { i: number; v: number }[] = [];
    values.forEach((v, i) => {
      if (v === null) {
        if (run.length) out.push(run);
        run = [];
      } else run.push({ i, v });
    });
    if (run.length) out.push(run);
    return out;
  };

  function move(clientX: number, el: Element) {
    const rect = el.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - M.left) / plotW) * (n - 1));
    setActive(Math.max(0, Math.min(n - 1, n <= 1 ? 0 : i)));
  }

  return (
    <figure className="space-y-2">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: `var(--${s.color})` }} />
            <span className="text-foreground">{s.name}</span>
          </li>
        ))}
      </ul>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="group"
          aria-label={ariaLabel}
          tabIndex={0}
          className="block h-auto w-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerMove={(e) => move(e.clientX, e.currentTarget)}
          onPointerDown={(e) => move(e.clientX, e.currentTarget)}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
            else if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
            else if (e.key === "Escape") setActive(null);
            else return;
            e.preventDefault();
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--muted-foreground)">
                {t}
              </text>
            </g>
          ))}

          {[0, Math.floor((n - 1) / 2), n - 1]
            .filter((i, k, a) => a.indexOf(i) === k && i >= 0)
            .map((i) => (
              <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fill="var(--muted-foreground)">
                {shortLabels[i]}
              </text>
            ))}

          {active !== null && <line x1={x(active)} x2={x(active)} y1={M.top} y2={H - M.bottom} stroke="var(--muted-foreground)" strokeWidth={1} />}

          {series.map((s) => (
            <g key={s.key}>
              {segments(s.values).map((seg, k) =>
                seg.length > 1 ? (
                  <path
                    key={k}
                    d={seg.map((p, j) => `${j === 0 ? "M" : "L"}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ")}
                    fill="none"
                    stroke={`var(--${s.color})`}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null,
              )}
              {s.values.map((v, i) => {
                if (v === null) return null;
                const last = i === s.values.length - 1 || s.values.slice(i + 1).every((w) => w === null);
                const isolated = (s.values[i - 1] ?? null) === null && (s.values[i + 1] ?? null) === null;
                if (!(showAllDots || last || isolated || active === i)) return null;
                return (
                  <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={`var(--${s.color})`} stroke="var(--card)" strokeWidth={2} />
                );
              })}
            </g>
          ))}
        </svg>

        {active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 space-y-1 rounded-lg border bg-popover px-3 py-2 text-sm whitespace-nowrap shadow-sm"
            style={{ left: `clamp(4.5rem, ${(x(active) / W) * 100}%, calc(100% - 4.5rem))` }}
          >
            <div className="text-xs text-muted-foreground">{labels[active]}</div>
            {series.map((s) => (
              <div key={s.key} className="flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: `var(--${s.color})` }} />
                <span className="font-bold tabular-nums">{s.values[active] === null ? "no value" : format(s.values[active]!)}</span>
                <span className="text-xs text-muted-foreground">{s.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
