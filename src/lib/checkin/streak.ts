import { addDays, diffDays, type Day } from "../dates";
import { forgivingStreak } from "../habits/streak";

export interface CheckInStats {
  /** Current show-up streak. One missed day is forgiven; two in a row end it. */
  current: number;
  longest: number;
  /** Days you have checked in, ever. */
  total: number;
}

/** How far back the current streak looks (days). */
const LOOKBACK = 400;

/**
 * Show-up streaks from the days you checked in. Reuses the forgiving rule of
 * the habit streaks: one missed day never breaks it, and a miss is never
 * counted in the number.
 */
export function checkInStats(checkedInDays: Day[], today: Day): CheckInStats {
  const set = new Set(checkedInDays.filter((d) => d <= today));
  if (set.size === 0) return { current: 0, longest: 0, total: 0 };

  const first = [...set].sort()[0];
  const span = Math.min(diffDays(first, today) + 1, LOOKBACK);

  // Newest first: units[0] is today, which never counts against you.
  const units = Array.from({ length: span }, (_, i) => set.has(addDays(today, -i)));
  const current = forgivingStreak(units);

  // Longest run, oldest to newest, with the same forgiveness.
  let run = 0;
  let misses = 0;
  let longest = 0;
  for (let i = units.length - 1; i >= 0; i--) {
    if (units[i]) {
      run++;
      misses = 0;
      longest = Math.max(longest, run);
    } else if (i > 0) {
      misses++;
      if (misses > 1) run = 0;
    }
  }

  return { current, longest: Math.max(longest, current), total: set.size };
}
