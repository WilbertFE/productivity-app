"use client";

import { useNowMs } from "@/hooks/use-now";
import { minutesIntoDay, timeToMinutes } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Task } from "@/lib/tasks/types";

const PX_PER_HOUR = 56;
const MIN_START_H = 6;
const MIN_END_H = 22;

/** The day's time boxes on a vertical timeline, with a line for "now" on today. */
export function Timeline({ tasks, timezone, showNow }: { tasks: Task[]; timezone: string; showNow: boolean }) {
  const nowMs = useNowMs();
  const boxed = tasks.filter((t) => t.start && t.end);

  const nowMin = showNow && nowMs ? minutesIntoDay(new Date(nowMs), timezone) : null;
  const hint = (
    <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
      No time boxes yet. Open a task&apos;s menu and choose &ldquo;Set time box&rdquo; to give it a from and to time.
    </p>
  );

  // Today always shows the hours, so the current time is visible; another day has nothing to show without boxes.
  if (boxed.length === 0 && !showNow) {
    return (
      <section aria-labelledby="timeline-title" className="space-y-2">
        <h2 id="timeline-title" className="text-lg font-bold">Timeline</h2>
        {hint}
      </section>
    );
  }

  // Stretch the hours to fit every box and the current time.
  const froms = [...boxed.map((t) => timeToMinutes(t.start!)), ...(nowMin === null ? [] : [nowMin])];
  const tos = [...boxed.map((t) => timeToMinutes(t.end!)), ...(nowMin === null ? [] : [nowMin])];
  const startMin = Math.min(MIN_START_H * 60, ...froms.map((m) => Math.floor(m / 60) * 60));
  const endMin = Math.max(MIN_END_H * 60, ...tos.map((m) => Math.ceil(m / 60) * 60));
  const px = (min: number) => ((min - startMin) / 60) * PX_PER_HOUR;
  const hours = Array.from({ length: (endMin - startMin) / 60 + 1 }, (_, i) => startMin / 60 + i);
  return (
    <section aria-labelledby="timeline-title" className="space-y-2">
      <h2 id="timeline-title" className="text-lg font-bold">Timeline</h2>
      {boxed.length === 0 && hint}
      <div className="relative ml-12 rounded-xl border bg-card" style={{ height: px(endMin) }}>
        {hours.map((h) => (
          <div key={h} className="absolute inset-x-0 border-t border-border/70" style={{ top: px(h * 60) }}>
            <span className="absolute -left-12 w-10 -translate-y-1/2 text-right text-xs text-muted-foreground tabular-nums">
              {/* hidden when the current time label would cover it */}
              {nowMin !== null && Math.abs(h * 60 - nowMin) < 12 ? "" : `${String(h % 24).padStart(2, "0")}:00`}
            </span>
          </div>
        ))}

        <ol>
          {boxed.map((t) => {
            const s = timeToMinutes(t.start!);
            const e = timeToMinutes(t.end!);
            return (
              <li
                key={t.id}
                className={cn(
                  "absolute inset-x-2 overflow-hidden rounded-lg border-l-4 px-2 py-1 text-sm",
                  t.done
                    ? "border-success bg-success/15 text-muted-foreground line-through"
                    : t.isPriority
                      ? "border-primary bg-primary/10"
                      : "border-input bg-secondary",
                )}
                style={{ top: px(s) + 1, height: Math.max(px(e) - px(s) - 2, 24) }}
              >
                <span className="font-semibold">{t.title}</span>
                <span className="ml-2 text-xs text-muted-foreground no-underline">
                  {t.start} to {t.end}
                </span>
              </li>
            );
          })}
        </ol>

        {nowMin !== null && (
          <div className="pointer-events-none absolute inset-x-0 z-10 h-0" style={{ top: px(nowMin) }}>
            <span className="absolute -left-12 w-10 -translate-y-1/2 text-right text-xs font-bold text-primary-text tabular-nums">
              <span className="sr-only">Now </span>
              {String(Math.floor(nowMin / 60)).padStart(2, "0")}:{String(nowMin % 60).padStart(2, "0")}
            </span>
            <span className="absolute -left-1.5 size-3 -translate-y-1/2 rounded-full bg-primary" aria-hidden />
            <span className="absolute inset-x-0 h-0.5 -translate-y-1/2 bg-primary" aria-hidden />
          </div>
        )}
      </div>
    </section>
  );
}
