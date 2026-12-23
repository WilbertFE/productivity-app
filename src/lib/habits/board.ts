import { weekDays, type Day } from "../dates";
import { evaluateHabit, habitCountsToday, habitStreak, type HabitStatus, type HabitStreak } from "./evaluate";
import type { Habit, HabitLog } from "./types";

export interface HabitCardData {
  habit: Habit;
  status: HabitStatus;
  streak: HabitStreak;
  /** Counts toward today's progress bar (daily habit; core only on a minimum day). */
  countsToday: boolean;
  /** Logs for the day, oldest first (so "undo" can remove the newest). */
  todayLogs: HabitLog[];
  /** Weekly habits: the 7 days of this week and which have a log. */
  week: { day: Day; logged: boolean }[] | null;
}

export interface HabitBoard {
  cards: HabitCardData[];
  /** Daily habits that count today, and how many are done. */
  done: number;
  total: number;
}

/** Everything the habits page and the Today strip need, computed from plain data. */
export function buildHabitBoard(habits: Habit[], logs: HabitLog[], today: Day, minimumDay: boolean): HabitBoard {
  const cards = habits.map((habit): HabitCardData => {
    const mine = logs.filter((l) => l.habitId === habit.id);
    const countsToday = habitCountsToday(habit, minimumDay);
    const status = evaluateHabit(habit, mine, today, { minimumDay });
    const logged = new Set(mine.map((l) => l.day));
    return {
      habit,
      status,
      streak: habitStreak(habit, mine, today),
      countsToday,
      todayLogs: mine.filter((l) => l.day === today),
      week: habit.type === "weekly_count" ? weekDays(today).map((day) => ({ day, logged: logged.has(day) })) : null,
    };
  });
  const counting = cards.filter((c) => c.countsToday);
  return { cards, done: counting.filter((c) => c.status.done).length, total: counting.length };
}
