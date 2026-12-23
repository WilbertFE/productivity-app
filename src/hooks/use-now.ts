import { useSyncExternalStore } from "react";

const STEP_MS = 15_000;

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, STEP_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

// Rounded to a 15 s step so the snapshot stays stable between ticks.
const getSnapshot = () => Math.floor(Date.now() / STEP_MS) * STEP_MS;
const getServerSnapshot = () => 0;

/** The current time in ms, refreshed every 15 s and when the tab becomes visible. 0 during server render. */
export function useNowMs(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
