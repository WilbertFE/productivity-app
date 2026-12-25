"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseClock, type Clock } from "@/lib/focus/clock";

const CHANGED = "stored-clock";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked: the clock just does not persist
  }
}

export const CLOCK_KEYS = { timer: "clock:timer", stopwatch: "clock:stopwatch" } as const;

/** A clock saved on this device, shared by every component that reads the same key. */
export function useStoredClock(key: string): [Clock, (next: Clock) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const clock = useMemo(() => parseClock(raw), [raw]);
  const save = useCallback(
    (next: Clock) => {
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event(CHANGED));
    },
    [key],
  );
  return [clock, save];
}
