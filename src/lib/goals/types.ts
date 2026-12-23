import type { Day } from "../dates";

export const GOAL_LEVELS = ["monthly", "weekly"] as const;
export type GoalLevel = (typeof GOAL_LEVELS)[number];

export const GOAL_STATUSES = ["active", "achieved", "dropped"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/** At most this many monthly goals can be active at once (from the brief). */
export const MAX_ACTIVE_MONTHLY = 3;

/** The fields a goal is described by. Used for the SMART check on create and edit. */
export interface GoalFields {
  level: GoalLevel;
  parentId: string | null;
  title: string;
  metricUnit: string;
  targetValue: number;
  startValue: number;
  deadline: Day;
  why: string | null;
  effortHoursPerWeek: number | null;
  important: boolean;
  urgentOverride: boolean | null;
}

export interface Goal extends GoalFields {
  id: string;
  status: GoalStatus;
  /** The day it was created, in the user's time zone. */
  createdDay: Day;
  achievedAt: string | null;
  sortOrder: number;
  /** start value plus every progress entry */
  current: number;
}
