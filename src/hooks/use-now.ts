import { useCallback, useSyncExternalStore } from "react";

/**
 * The current time in ms, refreshed every `stepMs` and when the tab becomes
 * visible again. The value is rounded down to the step so it stays stable
 * between ticks. It is 0 during server render, so check for that.
 */
export function useNowMs(stepMs = 15_000): number {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const id = setInterval(onChange, stepMs);
      document.addEventListener("visibilitychange", onChange);
      return () => {
        clearInterval(id);
        document.removeEventListener("visibilitychange", onChange);
      };
    },
    [stepMs],
  );
  const getSnapshot = useCallback(() => Math.floor(Date.now() / stepMs) * stepMs, [stepMs]);
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
