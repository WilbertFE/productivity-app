/**
 * Forgiving streaks. `units` are days (or weeks, for weekly habits), newest
 * first: units[0] is the current, still-open unit, units[1] is the one before,
 * and so on. true = the habit counted in that unit.
 *
 * - The open unit counts if it is already done, but never counts against you.
 * - One missed unit in a row is forgiven. Two misses in a row end the streak.
 * - Forgiven misses are not counted in the number.
 */
export function forgivingStreak(units: boolean[], forgive = 1): number {
  let streak = 0;
  let misses = 0;
  for (let i = 0; i < units.length; i++) {
    if (units[i]) {
      streak++;
      misses = 0;
    } else if (i > 0) {
      misses++;
      if (misses > forgive) break;
    }
  }
  return streak;
}
