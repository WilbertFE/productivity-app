import { todayFor } from "@/lib/dates";
import { listGoalViews } from "@/lib/data/goals";
import { getSettings } from "@/lib/data/settings";
import { MAX_ACTIVE_MONTHLY } from "@/lib/goals/types";
import { requireSession } from "@/lib/session";
import { GoalsView } from "./components/goals-view";

export default async function GoalsPage() {
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  // The layout saves the browser's time zone on the first visit, then refreshes.
  if (!settings.timezone) return <p className="text-muted-foreground">Setting things up…</p>;

  const today = todayFor(settings.timezone);
  const goals = await listGoalViews(userId, settings.timezone, today);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Goals</h1>
        <p className="text-muted-foreground">
          Up to {MAX_ACTIVE_MONTHLY} monthly goals, each with weekly steps. Every goal is specific, measurable and has a deadline.
        </p>
      </header>
      <GoalsView goals={goals} today={today} />
    </div>
  );
}
