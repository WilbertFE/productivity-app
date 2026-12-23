import { timeToMinutes } from "../dates";
import type { Task } from "./types";

export type NextAction =
  | { kind: "empty" } // nothing planned yet
  | { kind: "done" } // everything planned is finished
  | { kind: "current"; task: Task } // inside its time box right now
  | { kind: "upcoming"; task: Task } // time box starts soon
  | { kind: "next"; task: Task; late: boolean }; // no box right now; late = its box already ended

/** How soon a time box has to start to count as "up next" ahead of untimed work. */
export const UPCOMING_WINDOW_MIN = 30;

/**
 * Picks the one thing to show first.
 *  1. a task whose time box is happening now
 *  2. a time box starting within 30 minutes
 *  3. the first open task with no box yet (priorities first), or whose box has
 *     already passed: it simply stays on the list, nothing is marked failed
 *  4. otherwise the next time box, however far away
 * `nowMinutes` is minutes since local midnight, or null before the clock is known.
 */
export function pickNextAction(tasks: Task[], nowMinutes: number | null): NextAction {
  if (tasks.length === 0) return { kind: "empty" };
  const open = tasks.filter((t) => !t.done);
  if (open.length === 0) return { kind: "done" };

  const boxed = (t: Task) => (t.start && t.end ? { s: timeToMinutes(t.start), e: timeToMinutes(t.end) } : null);

  if (nowMinutes !== null) {
    const current = open.find((t) => {
      const b = boxed(t);
      return b && b.s <= nowMinutes && nowMinutes < b.e;
    });
    if (current) return { kind: "current", task: current };
  }

  const upcoming = open
    .filter((t) => {
      const b = boxed(t);
      return b && (nowMinutes === null || b.s > nowMinutes);
    })
    .sort((a, b) => timeToMinutes(a.start!) - timeToMinutes(b.start!))[0];

  if (upcoming && nowMinutes !== null && timeToMinutes(upcoming.start!) - nowMinutes <= UPCOMING_WINDOW_MIN) {
    return { kind: "upcoming", task: upcoming };
  }

  const pool = open
    .filter((t) => {
      const b = boxed(t);
      return !b || (nowMinutes !== null && b.e <= nowMinutes);
    })
    .sort((a, b) => Number(b.isPriority) - Number(a.isPriority));
  if (pool[0]) {
    const b = boxed(pool[0]);
    return { kind: "next", task: pool[0], late: !!b };
  }

  return upcoming ? { kind: "upcoming", task: upcoming } : { kind: "empty" };
}
