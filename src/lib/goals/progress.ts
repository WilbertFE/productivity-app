import { diffDays, type Day } from "../dates";

// Where a goal stands. The wording is calm: behind is "a little behind", never "failed".

export interface ProgressInput {
  startValue: number;
  targetValue: number;
  current: number;
  createdDay: Day;
  deadline: Day;
}

export type PaceStatus = "done" | "on_track" | "behind" | "past_due";

export interface GoalProgress {
  /** 0 to 100, whole number */
  percent: number;
  remaining: number;
  /** Days from today to the deadline, counting today. Negative once past. */
  daysLeft: number;
  remainingPerDay: number;
  remainingPerWeek: number;
  reached: boolean;
  status: PaceStatus;
}

const round = (n: number, places = 1) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** Whether the goal has been reached, for goals that go up and goals that go down. */
export function isReached(g: Pick<ProgressInput, "startValue" | "targetValue" | "current">): boolean {
  return g.targetValue >= g.startValue ? g.current >= g.targetValue : g.current <= g.targetValue;
}

export function progressFor(g: ProgressInput, today: Day): GoalProgress {
  const span = g.targetValue - g.startValue;
  const fraction = span === 0 ? 1 : Math.min(1, Math.max(0, (g.current - g.startValue) / span));
  const reached = isReached(g);
  const remaining = reached ? 0 : round(Math.abs(g.targetValue - g.current), 2);
  const daysLeft = diffDays(today, g.deadline) + 1;
  const daysForPace = Math.max(1, daysLeft);

  // Compare the share done with the share of time used, with some slack.
  const totalDays = Math.max(1, diffDays(g.createdDay, g.deadline) + 1);
  const used = Math.min(1, Math.max(0, (diffDays(g.createdDay, today) + 1) / totalDays));
  const slack = 0.15;

  let status: PaceStatus;
  if (reached) status = "done";
  else if (daysLeft <= 0) status = "past_due";
  else status = fraction >= used - slack ? "on_track" : "behind";

  return {
    percent: Math.round(fraction * 100),
    remaining,
    daysLeft,
    remainingPerDay: round(remaining / daysForPace, 2),
    remainingPerWeek: round((remaining / daysForPace) * 7, 1),
    reached,
    status,
  };
}

/** One calm sentence about the pace. */
export function paceNote(p: GoalProgress, unit: string): string {
  switch (p.status) {
    case "done":
      return "Target reached.";
    case "past_due":
      return "The deadline has passed. Move it later, or let this one go.";
    case "behind":
      return `A little behind. About ${p.remainingPerWeek} ${unit} a week gets you there.`;
    case "on_track":
      return p.daysLeft <= 1 ? "Due today." : `On track. ${p.daysLeft} days left.`;
  }
}
