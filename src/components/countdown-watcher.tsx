"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { useNowMs } from "@/hooks/use-now";
import { CLOCK_KEYS, useStoredClock } from "@/hooks/use-stored-clock";
import { notify, playChime } from "@/lib/focus/alerts";
import { pause, remaining } from "@/lib/focus/clock";

/** Rings the plain timer when it reaches zero, on whichever page of the app is open. */
export function CountdownWatcher() {
  const [clock, save] = useStoredClock(CLOCK_KEYS.timer);
  const now = useNowMs(500);

  useEffect(() => {
    if (!now || clock.startedAt === null || clock.targetMs === null || remaining(clock, now) > 0) return;
    // Stopping it first means it can only ring once.
    save({ ...pause(clock, now), savedMs: clock.targetMs });
    playChime();
    notify("Time is up", "Your timer finished.");
    toast("Time is up");
  }, [now, clock, save]);

  return null;
}
