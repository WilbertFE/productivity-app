import { formatMinutes } from "../habits/describe";
import type { ReviewSummary } from "./summary";
import type { WeekGoal, WeekStats } from "./stats";

// The built-in review, used whenever the AI helper is not set up or fails.
// Plain rules over the week's figures. It is calm on purpose: a slow week is
// information, never a scolding, and no sentence says "failed".

const pct = (rate: number) => `${Math.round(rate * 100)}%`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = (text: string, max = 160) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

function behind(goals: WeekGoal[]): WeekGoal[] {
  return goals.filter((g) => g.status === "behind" || g.status === "past_due").sort((a, b) => b.remainingPerWeek - a.remainingPerWeek);
}

export function basicSummary(stats: WeekStats): ReviewSummary {
  const { totals, tasks, habits, goals, reached } = stats;

  if (stats.quiet) {
    return {
      headline: "A quiet week so far.",
      wins: [],
      slipped: [],
      nextWeek: ["Check in once a day, even on a slow day. It takes one tap.", "Pick one small thing to plan for tomorrow evening."],
      encouragement: "A fresh week is always one plan away.",
    };
  }

  const wins: string[] = [];
  for (const g of reached) wins.push(`You reached “${g.title}”: ${g.target} ${g.unit}.`);
  if (tasks.done > 0) wins.push(`You finished ${plural(tasks.done, "task")}${tasks.planned > 0 ? ` of ${tasks.planned} planned` : ""}.`);
  if (habits.rate !== null && habits.rate >= 0.6) wins.push(`Habits were met on ${pct(habits.rate)} of habit-days.`);
  if (habits.best && habits.best.rate >= 0.6) wins.push(`${habits.best.name} went best at ${pct(habits.best.rate)}.`);
  for (const g of goals.filter((x) => x.gained > 0)) wins.push(`“${g.title}” moved by ${g.gained} ${g.unit} (now ${g.percent}%).`);
  if (totals.checkInDays >= 4) wins.push(`You showed up on ${totals.checkInDays} of ${stats.range.days} days.`);
  if (totals.focusMin >= 60) wins.push(`${formatMinutes(totals.focusMin)} of focused study time.`);

  const slipped: string[] = [];
  if (tasks.slipped > 0) slipped.push(`${plural(tasks.slipped, "planned task")} did not get done. They are waiting in your list.`);
  if (habits.weakest && habits.weakest.rate < 0.6) slipped.push(`${habits.weakest.name} was met on ${pct(habits.weakest.rate)} of days.`);
  for (const g of behind(goals)) {
    slipped.push(
      g.status === "past_due"
        ? `“${g.title}” is past its deadline. Move it later, or let it go.`
        : `“${g.title}” is a little behind. About ${g.remainingPerWeek} ${g.unit} a week gets you there.`,
    );
  }

  const next: string[] = [];
  const firstBehind = behind(goals)[0];
  if (firstBehind && firstBehind.status !== "past_due") next.push(`Plan one small step for “${firstBehind.title}” on Monday.`);
  if (tasks.slipped > 0) next.push(`Look at the ${plural(tasks.slipped, "unfinished task")}: re-plan the ones that still matter, drop the rest.`);
  if (habits.weakest && habits.weakest.rate < 0.6) next.push(`Pick one easy day to do ${habits.weakest.name}, and keep it small.`);
  if (goals.length === 0) next.push("Add one weekly goal, a small step toward something you care about.");
  if (next.length === 0) next.push("Keep the same routine. It is working.");

  const headline =
    habits.rate !== null && habits.rate >= 0.8
      ? "A steady week, with most habits on track."
      : tasks.done > 0 || wins.length > 0
        ? "A decent week, with some real progress."
        : "A lighter week. There is room to start small.";

  return {
    headline,
    wins: wins.slice(0, 3).map((t) => cap(t)),
    slipped: slipped.slice(0, 3).map((t) => cap(t)),
    nextWeek: next.slice(0, 3).map((t) => cap(t)),
    encouragement: "One small step on Monday is enough to start.",
  };
}
