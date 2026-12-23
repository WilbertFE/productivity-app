import { addDays, diffDays, timeToMinutes, weekDays, weekStart, type Day } from "../dates";
import { formatMinutes } from "./describe";
import { forgivingStreak } from "./streak";
import type { Habit, HabitLog, HabitType, Targets } from "./types";

// Pure functions: given a habit and its logs, decide how a day is going.
// Nothing here touches the database or the clock.

/** Types that are judged every day (the others are weekly or interval based). */
const DAILY_TYPES: HabitType[] = ["check", "quantity", "duration", "sleep", "limit", "daily_ratio"];

export function isDailyHabit(type: HabitType): boolean {
  return DAILY_TYPES.includes(type);
}

/** Whether a habit counts toward today's progress. On a minimum day only core habits do. */
export function habitCountsToday(habit: Habit, minimumDay: boolean): boolean {
  if (!isDailyHabit(habit.type)) return false;
  return minimumDay ? habit.isCore : true;
}

/** Types where a new log replaces the day's earlier one instead of adding to it. */
export function isSinglePerDay(type: HabitType): boolean {
  return type === "check" || type === "weekly_count" || type === "interval" || type === "sleep" || type === "daily_ratio";
}

// ---- sleep -----------------------------------------------------------------

export interface SleepChecks {
  hours: number;
  inBedByTarget: boolean;
  upByTarget: boolean;
  enoughHours: boolean;
  passed: number;
}

/**
 * One log (bed time + wake time) gives all three sleep results. The log
 * belongs to the day you woke up. A bed time before noon (for example 00:30)
 * means after midnight.
 */
export function sleepChecks(
  target: Targets["sleep"],
  data: { bedTime?: string; wakeTime?: string } | null,
): SleepChecks | null {
  if (!data?.bedTime || !data.wakeTime) return null;
  const DAY = 24 * 60;
  const toAbs = (t: string) => {
    const m = timeToMinutes(t);
    return m >= 12 * 60 ? m : m + DAY;
  };
  const bedAbs = toAbs(data.bedTime);
  const wakeAbs = timeToMinutes(data.wakeTime) + DAY;
  const hours = Math.round(((wakeAbs - bedAbs) / 60) * 10) / 10;

  const inBedByTarget = bedAbs <= toAbs(target.bedBy);
  const upByTarget = timeToMinutes(data.wakeTime) <= timeToMinutes(target.wakeBy);
  const enoughHours = hours >= target.minHours;
  return { hours, inBedByTarget, upByTarget, enoughHours, passed: [inBedByTarget, upByTarget, enoughHours].filter(Boolean).length };
}

// ---- status for one day -----------------------------------------------------

export interface HabitStatus {
  habitId: string;
  /** Counts for this day: the full target, or the minimum on a minimum day. */
  met: boolean;
  metFull: boolean;
  /** Core habit with a smaller version that was reached (also true when the full target is). */
  metMinimum: boolean;
  /** Something was logged on this day. */
  logged: boolean;
  /** Done for the day's progress bar: `met`, and for limit habits only once usage was logged. */
  done: boolean;
  /** 0 to 1, for the progress bar. */
  progress: number;
  label: string;
  detail?: string;
  /** The minimum target is the one being judged. */
  usedMinimum: boolean;
  /** Counts toward a streak. */
  counts: boolean;
  /** Logging this today should earn XP (acted today and it counts). */
  earnsXp: boolean;
  /** Key that makes the XP award happen once (per day, or per week for weekly habits). */
  xpRef: string;
  sleep?: SleepChecks | null;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

export function evaluateHabit(
  habit: Habit,
  allLogs: HabitLog[],
  day: Day,
  opts: { minimumDay?: boolean } = {},
): HabitStatus {
  const logs = allLogs.filter((l) => l.habitId === habit.id && l.day <= day);
  const today = logs.filter((l) => l.day === day);
  const logged = today.length > 0;
  const sum = today.reduce((a, l) => a + l.value, 0);
  const hasMin = habit.isCore && habit.minimum !== null;
  const useMin = !!opts.minimumDay && hasMin;

  const base = {
    habitId: habit.id,
    logged,
    usedMinimum: useMin,
    xpRef: `${habit.id}:${day}`,
  };

  const finish = (s: {
    metFull: boolean;
    metMinimum?: boolean;
    progress: number;
    label: string;
    detail?: string;
    needsLog?: boolean;
    sleep?: SleepChecks | null;
    xpRef?: string;
  }): HabitStatus => {
    const metMinimum = s.metMinimum ?? s.metFull;
    const met = useMin ? metMinimum : s.metFull;
    const counts = (metMinimum || s.metFull) && (!s.needsLog || logged);
    return {
      ...base,
      xpRef: s.xpRef ?? base.xpRef,
      met,
      done: met && (!s.needsLog || logged),
      metFull: s.metFull,
      metMinimum: metMinimum || s.metFull,
      progress: clamp01(s.progress),
      label: s.label,
      detail: s.detail,
      counts,
      earnsXp: counts && logged,
      sleep: s.sleep,
    };
  };

  switch (habit.type) {
    case "check": {
      return finish({ metFull: logged, progress: logged ? 1 : 0, label: logged ? "Done" : "Not done yet" });
    }

    case "quantity": {
      const t = habit.target as Targets["quantity"];
      const min = hasMin ? (habit.minimum as { amount: number }).amount : t.amount;
      const goal = useMin ? min : t.amount;
      return finish({
        metFull: sum >= t.amount,
        metMinimum: sum >= min,
        progress: sum / goal,
        label: `${sum} / ${goal} ${t.unit ?? "ml"}`,
        detail: useMin ? `Minimum day (full: ${t.amount})` : undefined,
      });
    }

    case "duration": {
      const t = habit.target as Targets["duration"];
      const min = hasMin ? (habit.minimum as { minutes: number }).minutes : t.minutes;
      const goal = useMin ? min : t.minutes;
      return finish({
        metFull: sum >= t.minutes,
        metMinimum: sum >= min,
        progress: sum / goal,
        label: `${formatMinutes(sum)} / ${formatMinutes(goal)}`,
        detail: useMin ? `Minimum day (full: ${formatMinutes(t.minutes)})` : undefined,
      });
    }

    case "weekly_count": {
      const t = habit.target as Targets["weekly_count"];
      const week = new Set(weekDays(day));
      const count = new Set(logs.filter((l) => week.has(l.day)).map((l) => l.day)).size;
      const stretch = t.max && t.max > t.min ? `, up to ${t.max}` : "";
      return finish({
        metFull: count >= t.min,
        progress: count / t.min,
        label: `${count} of ${t.min} this week${stretch}`,
        xpRef: `${habit.id}:w${weekStart(day)}`,
      });
    }

    case "interval": {
      const t = habit.target as Targets["interval"];
      const last = logs.reduce<string | null>((acc, l) => (acc === null || l.day > acc ? l.day : acc), null);
      const since = last === null ? null : diffDays(last, day);
      const onTrack = since !== null && since <= t.everyDays;
      const when = since === null ? "Not logged yet" : since === 0 ? "Done today" : since === 1 ? "Last: yesterday" : `Last: ${since} days ago`;
      return finish({
        metFull: onTrack,
        progress: since === null ? 0 : 1 - Math.max(0, since - 1) / t.everyDays,
        label: when,
        detail: `Every ${t.everyDays} day${t.everyDays === 1 ? "" : "s"}`,
      });
    }

    case "sleep": {
      const t = habit.target as Targets["sleep"];
      const checks = logged ? sleepChecks(t, today[today.length - 1].data) : null;
      if (!checks) return finish({ metFull: false, progress: 0, label: "Log last night", sleep: null });
      return finish({
        metFull: checks.passed === 3,
        progress: checks.passed / 3,
        label: `${checks.hours} h · ${checks.passed} of 3 targets`,
        sleep: checks,
      });
    }

    case "limit": {
      const t = habit.target as Targets["limit"];
      return finish({
        metFull: sum <= t.maxMinutes,
        progress: sum <= t.maxMinutes ? 1 : 0,
        label: `${formatMinutes(sum)} of ${formatMinutes(t.maxMinutes)} limit`,
        needsLog: true,
      });
    }

    case "daily_ratio": {
      const t = habit.target as Targets["daily_ratio"];
      const from = addDays(day, -(t.windowDays - 1));
      const window = new Map<string, number>();
      for (const l of logs) if (l.day >= from) window.set(l.day, l.value); // later logs replace earlier ones
      const yes = [...window.values()].filter((v) => v >= 1).length;
      const share = window.size === 0 ? null : Math.round((yes / window.size) * 100);
      const todayYes = today.some((l) => l.value >= 1);
      return finish({
        metFull: todayYes,
        progress: todayYes ? 1 : 0,
        label: !logged ? "Not logged yet" : todayYes ? "Yes today" : "Not today",
        detail: share === null ? undefined : `${share}% over ${Math.min(window.size, t.windowDays)} days (goal ${Math.round(t.minRatio * 100)}%)`,
        needsLog: true,
      });
    }
  }
}

// ---- streaks ---------------------------------------------------------------

export interface HabitStreak {
  count: number;
  unit: "day" | "week";
}

const STREAK_LOOKBACK_DAYS = 120;

/**
 * Current streak, forgiving: one missed day in a row is fine, two end it.
 * Weekly habits count weeks. Meeting the minimum keeps a streak alive.
 */
export function habitStreak(habit: Habit, logs: HabitLog[], today: Day): HabitStreak {
  const mine = logs.filter((l) => l.habitId === habit.id);

  if (habit.type === "weekly_count") {
    const t = habit.target as Targets["weekly_count"];
    const weeks = Math.floor(STREAK_LOOKBACK_DAYS / 7);
    const units = Array.from({ length: weeks }, (_, i) => {
      const days = new Set(weekDays(addDays(weekStart(today), -7 * i)));
      return new Set(mine.filter((l) => days.has(l.day)).map((l) => l.day)).size >= t.min;
    });
    return { count: forgivingStreak(units), unit: "week" };
  }

  const units = Array.from({ length: STREAK_LOOKBACK_DAYS }, (_, i) => {
    const s = evaluateHabit(habit, mine, addDays(today, -i));
    return s.counts;
  });
  return { count: forgivingStreak(units), unit: "day" };
}
