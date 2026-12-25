"use client";

import { useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useNowMs } from "@/hooks/use-now";
import { CLOCK_KEYS, useStoredClock } from "@/hooks/use-stored-clock";
import { unlockAudio } from "@/lib/focus/alerts";
import { EMPTY_CLOCK, MAX_COUNTDOWN_MIN, formatClockTime, pause, remaining, start } from "@/lib/focus/clock";

const CHIPS = [5, 10, 15, 30, 60];

export function Countdown() {
  const [clock, save] = useStoredClock(CLOCK_KEYS.timer);
  const now = useNowMs(250);
  const [minutes, setMinutes] = useState("10");

  const target = clock.targetMs;
  const running = clock.startedAt !== null;
  const left = target === null ? 0 : remaining(clock, now);
  const finished = target !== null && !running && clock.savedMs >= target;
  const chosen = Number(minutes);
  const valid = Number.isInteger(chosen) && chosen >= 1 && chosen <= MAX_COUNTDOWN_MIN;

  function begin(min: number) {
    unlockAudio(); // a tap is what lets the sound play later
    const at = Date.now();
    save(start({ ...EMPTY_CLOCK, targetMs: min * 60_000 }, at));
  }

  return (
    <section aria-label="Countdown timer" className="space-y-5 rounded-2xl border-2 border-primary bg-card p-5">
      {target === null ? (
        <>
          <div className="grid grid-cols-5 gap-2" role="group" aria-label="Minutes">
            {CHIPS.map((m) => (
              <Button key={m} type="button" variant={chosen === m ? "default" : "outline"} aria-pressed={chosen === m} onClick={() => setMinutes(String(m))}>
                {m}
              </Button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="countdown-minutes">Minutes</Label>
            <Input
              id="countdown-minutes"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_COUNTDOWN_MIN}
              className="h-11"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </div>
          <Button type="button" size="lg" className="w-full" disabled={!valid} onClick={() => begin(chosen)}>
            <Play aria-hidden /> Start timer
          </Button>
        </>
      ) : (
        <>
          <p className="text-center text-7xl font-bold tracking-tight tabular-nums" role="timer" aria-live="off">
            {formatClockTime(Math.ceil(left / 1000) * 1000)}
          </p>
          {finished && <p className="text-center font-semibold text-success-text">Time is up.</p>}
          <Progress value={((target - left) / target) * 100} className="h-3" aria-label="Timer progress" />
          <div className="grid grid-cols-3 gap-3">
            {!finished && (
              <Button
                type="button"
                size="lg"
                className="col-span-2"
                onClick={() => {
                  unlockAudio();
                  save(running ? pause(clock, Date.now()) : start(clock, Date.now()));
                }}
              >
                {running ? <Pause aria-hidden /> : <Play aria-hidden />} {running ? "Pause" : "Resume"}
              </Button>
            )}
            <Button type="button" size="lg" variant="outline" className={finished ? "col-span-3" : undefined} onClick={() => save(EMPTY_CLOCK)}>
              <RotateCcw aria-hidden /> Reset
            </Button>
          </div>
        </>
      )}
      <p className="text-sm text-muted-foreground">It rings while the app is open. It cannot ring on a locked phone or a closed tab.</p>
    </section>
  );
}
