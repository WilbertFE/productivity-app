import type { Day } from "../dates";
import { isUrgent, quadrant, urgencyNote, type Quadrant } from "./matrix";
import { paceNote, progressFor, type GoalProgress } from "./progress";
import type { Goal } from "./types";

/** A goal with everything the screens need: where it sits in the matrix and how it is going. */
export interface GoalView extends Goal {
  quadrant: Quadrant;
  urgent: boolean;
  urgencyNote: string;
  progress: GoalProgress;
  paceNote: string;
}

export function toView(goal: Goal, today: Day): GoalView {
  const progress = progressFor(goal, today);
  return {
    ...goal,
    quadrant: quadrant(goal, today),
    urgent: isUrgent(goal, today),
    urgencyNote: urgencyNote(goal, today),
    progress,
    paceNote: paceNote(progress, goal.metricUnit),
  };
}
