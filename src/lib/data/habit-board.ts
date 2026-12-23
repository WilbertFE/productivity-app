import "server-only";
import { addDays } from "../dates";
import { buildHabitBoard, type HabitBoard } from "../habits/board";
import { listHabits } from "./habits";
import { listLogs } from "./habit-logs";

/** Streaks look back about 4 months, so that is how many logs are loaded. */
const LOOKBACK_DAYS = 126;

export async function loadHabitBoard(userId: string, today: string, minimumDay: boolean): Promise<HabitBoard> {
  const [habits, logs] = await Promise.all([listHabits(userId), listLogs(userId, addDays(today, -LOOKBACK_DAYS), today)]);
  return buildHabitBoard(habits, logs, today, minimumDay);
}
