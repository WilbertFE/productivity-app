export const MAX_PLANNED = 5;
export const MAX_PRIORITIES = 3;
/** Minutes before a time box that a reminder can be sent. */
export const REMIND_OPTIONS = [30, 60] as const;
export type RemindMinutes = (typeof REMIND_OPTIONS)[number];

export interface Task {
  id: string;
  title: string;
  /** null = still in the dump */
  day: string | null;
  isPriority: boolean;
  /** time box, local "HH:mm" in the user's time zone */
  start: string | null;
  end: string | null;
  done: boolean;
  /** Reminder before the time box; null = off. */
  remindMinutes: RemindMinutes | null;
  sortOrder: number;
  /** The weekly goal this task is a step toward. */
  weeklyGoalId: string | null;
  goalTitle: string | null;
}

/** Result of a change that may have earned XP. */
export interface TaskResult {
  task: Task;
  xp: number;
}
