import { addDays, isValidDay, type Day } from "../dates";
import { MAX_ACTIVE_MONTHLY, type GoalFields } from "./types";

// The SMART check. Specific, Measurable, Time-bound and the monthly-goal limit
// block saving ("fail"). Achievable and Relevant only warn. Pure: no database, no clock.

export type SmartState = "pass" | "warn" | "fail";

export interface SmartResult {
  state: SmartState;
  message: string;
}

export interface SmartReport {
  s: SmartResult;
  m: SmartResult;
  a: SmartResult;
  r: SmartResult;
  t: SmartResult;
  /** Nothing failed, so the goal can be saved (warnings are fine). */
  ok: boolean;
  /** The messages of everything that failed. */
  failures: string[];
  warnings: string[];
}

export interface SmartContext {
  today: Day;
  /** The monthly goal a weekly goal belongs to. */
  parent: { deadline: Day } | null;
  /** Hours a week already promised to other active goals of the same level. */
  otherEffortHours: number;
  /** Active monthly goals, not counting the one being saved. */
  activeMonthly: number;
  /** Weekly pace you have kept on finished goals with the same unit, if any. */
  usualPacePerWeek: number | null;
  /** Check the deadline against today and the parent. False when editing a goal and the deadline did not change. */
  deadlineIsNew: boolean;
}

/** More than this many hours a week across active goals is more than a student week holds. */
export const MAX_WEEKLY_EFFORT_HOURS = 20;
const MONTHLY_MAX_DAYS = 31;
const WEEKLY_MAX_DAYS = 7;
/** Needing this many times your usual pace is a stretch worth a warning. */
const STRETCH_FACTOR = 1.5;

/** Words that carry no meaning of their own, so a title made only of these and vague words says nothing. */
const FILLER = new Set(["to", "be", "more", "much", "a", "an", "the", "my", "myself", "better", "harder", "good", "well", "some", "really", "very", "just", "i", "want", "will", "get", "become", "do", "make", "of", "and", "in", "at", "on"]);
const VAGUE = new Set([
  "improve", "productive", "productivity", "healthy", "health", "fit", "fitter", "success", "successful", "happy", "happier",
  "motivated", "focused", "focus", "disciplined", "organized", "organised", "smarter", "stronger", "life", "everything",
  "things", "stuff", "skills", "habits", "goals", "work", "better",
]);

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/** Whether a title says what will be done and to what, rather than a wish like "get better". */
export function isSpecificTitle(title: string): boolean {
  const all = words(title);
  if (all.length < 2) return false;
  const meaningful = all.filter((w) => !FILLER.has(w));
  if (meaningful.length === 0) return false;
  // "Study more" leaves one word; "improve my life" leaves only vague ones.
  if (meaningful.length < 2 && !meaningful.some((w) => /\d/.test(w))) return false;
  return meaningful.some((w) => !VAGUE.has(w));
}

const pass = (message: string): SmartResult => ({ state: "pass", message });
const warn = (message: string): SmartResult => ({ state: "warn", message });
const fail = (message: string): SmartResult => ({ state: "fail", message });

const round1 = (n: number) => Math.round(n * 10) / 10;

export function checkSmart(goal: GoalFields, ctx: SmartContext): SmartReport {
  const title = goal.title.trim();

  // S: specific
  const s =
    title.length < 5
      ? fail("Say what you will do, in a few words. For example: Finish 3 chapters of the OS textbook.")
      : !isSpecificTitle(title)
        ? fail("That is a wish, not an outcome. Say what you will do and to what, like “Read 2 chapters of the OS textbook”.")
        : pass("Clear outcome.");

  // M: measurable
  const unit = goal.metricUnit.trim();
  const m =
    !unit
      ? fail("Add what you count, like chapters, hours, kilometres or pages.")
      : !Number.isFinite(goal.targetValue) || goal.targetValue <= 0
        ? fail("Add a target number above zero.")
        : goal.targetValue === goal.startValue
          ? fail("The target is the same as where you start. Pick a different number.")
          : pass(`Counted in ${unit}: ${goal.startValue} to ${goal.targetValue}.`);

  // T: time-bound
  let t: SmartResult;
  if (!isValidDay(goal.deadline)) {
    t = fail("Pick a deadline.");
  } else if (!ctx.deadlineIsNew) {
    t = pass("Deadline set.");
  } else if (goal.deadline < ctx.today) {
    t = fail("The deadline is in the past. Pick today or a later day.");
  } else if (goal.level === "monthly" && goal.deadline > addDays(ctx.today, MONTHLY_MAX_DAYS)) {
    t = fail(`A monthly goal is due within ${MONTHLY_MAX_DAYS} days. Pick an earlier deadline, or aim for a smaller first step.`);
  } else if (goal.level === "weekly" && goal.deadline > addDays(ctx.today, WEEKLY_MAX_DAYS)) {
    t = fail(`A weekly goal is due within ${WEEKLY_MAX_DAYS} days. Pick an earlier deadline.`);
  } else if (goal.level === "weekly" && ctx.parent && goal.deadline > ctx.parent.deadline) {
    t = fail("A weekly step cannot end after its monthly goal. Pick an earlier deadline.");
  } else {
    t = pass("Deadline set.");
  }

  // A: achievable. The limit of 3 monthly goals is a hard rule, the rest only warn.
  let a: SmartResult;
  const effort = goal.effortHoursPerWeek;
  if (goal.level === "monthly" && ctx.activeMonthly >= MAX_ACTIVE_MONTHLY) {
    a = fail(`You already have ${MAX_ACTIVE_MONTHLY} monthly goals. Finish or drop one first, so each one gets real attention.`);
  } else if (effort !== null && effort + ctx.otherEffortHours > MAX_WEEKLY_EFFORT_HOURS) {
    a = warn(
      `With your other goals that is ${round1(effort + ctx.otherEffortHours)} hours a week. Over ${MAX_WEEKLY_EFFORT_HOURS} is a lot: consider a smaller target.`,
    );
  } else {
    const needed = neededPerWeek(goal, ctx.today);
    if (needed !== null && ctx.usualPacePerWeek !== null && needed > ctx.usualPacePerWeek * STRETCH_FACTOR) {
      a = warn(
        `You would need about ${round1(needed)} ${unit || "units"} a week. Your usual is about ${round1(ctx.usualPacePerWeek)}. A smaller target is easier to keep.`,
      );
    } else if (effort === null) {
      a = pass("Add the hours a week you can give it, and I will check it fits next to your other goals.");
    } else {
      a = pass("Looks doable next to your other goals.");
    }
  }

  // R: relevant
  let r: SmartResult;
  if (goal.level === "weekly" && !ctx.parent) {
    r = warn("Link this step to one of your monthly goals so it moves something that matters.");
  } else if (goal.level === "monthly" && !goal.why?.trim()) {
    r = warn("Add one line on why this matters. It helps when motivation dips.");
  } else {
    r = pass(goal.level === "weekly" ? "A step toward a monthly goal." : "You know why it matters.");
  }

  const entries = [s, m, a, r, t];
  const failures = entries.filter((e) => e.state === "fail").map((e) => e.message);
  const warnings = entries.filter((e) => e.state === "warn").map((e) => e.message);
  return { s, m, a, r, t, ok: failures.length === 0, failures, warnings };
}

/** How much a week the goal needs from today to its deadline (at least one week is assumed). */
function neededPerWeek(goal: GoalFields, today: Day): number | null {
  if (!isValidDay(goal.deadline) || goal.deadline < today) return null;
  const days = Math.max(1, Math.round((Date.parse(`${goal.deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) + 1);
  const weeks = Math.max(1, days / 7);
  return Math.abs(goal.targetValue - goal.startValue) / weeks;
}
