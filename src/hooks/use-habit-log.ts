"use client";

import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { HabitCardData } from "@/lib/habits/board";

interface LogBody {
  value?: number;
  data?: { bedTime: string; wakeTime: string };
}

/** Logs and undoes habit entries. Shared by the habits page and the Today strip. */
export function useHabitLog(data: HabitCardData) {
  const { run, pending } = useMutate();
  const { habit, todayLogs } = data;

  const log = (body: LogBody = {}) =>
    run(() => api<{ xp: number }>("/api/habit-logs", { method: "POST", body: { habitId: habit.id, ...body } }), habit.name);

  const last = todayLogs[todayLogs.length - 1];
  const undo = () => (last ? run(() => api(`/api/habit-logs?id=${last.id}`, { method: "DELETE" })) : Promise.resolve(false));

  return { log, undo, canUndo: !!last, pending };
}
