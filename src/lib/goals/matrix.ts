import { addDays, diffDays, type Day } from "../dates";

// Eisenhower matrix for goals. "Important" is your call. "Urgent" comes from the
// deadline (7 days or less) unless you override it. Pure: no database, no clock.

export const URGENT_WITHIN_DAYS = 7;

export type Quadrant = "do" | "schedule" | "limit" | "drop";

export const QUADRANTS: Quadrant[] = ["do", "schedule", "limit", "drop"];

export const QUADRANT_INFO: Record<Quadrant, { label: string; hint: string }> = {
  do: { label: "Do now", hint: "Important and urgent" },
  schedule: { label: "Schedule", hint: "Important, not urgent yet" },
  limit: { label: "Keep it small", hint: "Urgent, but not important" },
  drop: { label: "Maybe drop", hint: "Neither important nor urgent" },
};

export interface MatrixFields {
  deadline: Day;
  important: boolean;
  urgentOverride: boolean | null;
}

/** Urgent when you say so, otherwise when the deadline is within a week (or already passed). */
export function isUrgent(goal: Pick<MatrixFields, "deadline" | "urgentOverride">, today: Day): boolean {
  if (goal.urgentOverride !== null) return goal.urgentOverride;
  return goal.deadline <= addDays(today, URGENT_WITHIN_DAYS);
}

export function quadrant(goal: MatrixFields, today: Day): Quadrant {
  const urgent = isUrgent(goal, today);
  if (goal.important) return urgent ? "do" : "schedule";
  return urgent ? "limit" : "drop";
}

/** Why a goal is urgent, in words: "Urgent: due in 3 days" or "Not urgent: due in 20 days". */
export function urgencyNote(goal: Pick<MatrixFields, "deadline" | "urgentOverride">, today: Day): string {
  const urgent = isUrgent(goal, today);
  if (goal.urgentOverride !== null) return urgent ? "Marked urgent by you" : "Marked not urgent by you";
  const left = diffDays(today, goal.deadline);
  const when = left < 0 ? "past its deadline" : left === 0 ? "due today" : `due in ${left} day${left === 1 ? "" : "s"}`;
  return `${urgent ? "Urgent" : "Not urgent"}: ${when}`;
}

/** Orders goals by quadrant, then earliest deadline, then the most work still needed per day. */
export function sortGoals<T extends MatrixFields & { remainingPerDay: number }>(goals: T[], today: Day): T[] {
  const rank = (g: T) => QUADRANTS.indexOf(quadrant(g, today));
  return [...goals].sort(
    (a, b) => rank(a) - rank(b) || a.deadline.localeCompare(b.deadline) || b.remainingPerDay - a.remainingPerDay,
  );
}
