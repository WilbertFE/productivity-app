"use client";

import { Flag, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNowMs } from "@/hooks/use-now";
import { CLOCK_KEYS, useStoredClock } from "@/hooks/use-stored-clock";
import { EMPTY_CLOCK, elapsed, formatClockTime, lap, pause, start } from "@/lib/focus/clock";

export function Stopwatch() {
  const [clock, save] = useStoredClock(CLOCK_KEYS.stopwatch);
  const now = useNowMs(100);
  const running = clock.startedAt !== null;
  const total = elapsed(clock, now);

  return (
    <section aria-label="Stopwatch" className="space-y-5 rounded-2xl border-2 border-primary bg-card p-5">
      <p className="text-center text-6xl font-bold tracking-tight tabular-nums sm:text-7xl" role="timer" aria-live="off">
        {formatClockTime(total, true)}
      </p>

      <div className="grid grid-cols-2 gap-3">
        <Button type="button" size="lg" className="col-span-2" onClick={() => save(running ? pause(clock, Date.now()) : start(clock, Date.now()))}>
          {running ? <Pause aria-hidden /> : <Play aria-hidden />} {running ? "Pause" : total > 0 ? "Resume" : "Start"}
        </Button>
        <Button type="button" variant="outline" disabled={!running} onClick={() => save(lap(clock, Date.now()))}>
          <Flag aria-hidden /> Lap
        </Button>
        <Button type="button" variant="outline" disabled={total === 0 && !running} onClick={() => save(EMPTY_CLOCK)}>
          <RotateCcw aria-hidden /> Reset
        </Button>
      </div>

      {clock.laps.length > 0 && (
        <ol className="divide-y rounded-lg border" aria-label="Laps">
          {clock.laps
            .map((at, i) => ({ n: i + 1, at, split: at - (clock.laps[i - 1] ?? 0) }))
            .reverse()
            .map((l) => (
              <li key={l.n} className="flex items-center justify-between gap-3 p-3 tabular-nums">
                <span className="font-semibold">Lap {l.n}</span>
                <span className="text-muted-foreground">+{formatClockTime(l.split, true)}</span>
                <span className="font-semibold">{formatClockTime(l.at, true)}</span>
              </li>
            ))}
        </ol>
      )}
    </section>
  );
}
