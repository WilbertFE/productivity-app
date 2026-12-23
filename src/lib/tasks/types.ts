export const MAX_PLANNED = 5;
export const MAX_PRIORITIES = 3;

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
