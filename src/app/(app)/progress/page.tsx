import { todayFor } from "@/lib/dates";
import { listGoalViews } from "@/lib/data/goals";
import { loadProgress } from "@/lib/data/progress";
import { getSettings } from "@/lib/data/settings";
import { dayLabel } from "@/lib/format-day";
import { isRange } from "@/lib/progress/ranges";
import { requireSession } from "@/lib/session";
import { GoalsProgress } from "./components/goals-progress";
import { HabitGrid } from "./components/habit-grid";
import { HabitTable } from "./components/habit-table";
import { ProgressCharts } from "./components/progress-charts";
import { ProgressTabs } from "./components/progress-tabs";
import { RangeTabs } from "./components/range-tabs";
import { SummaryTiles } from "./components/summary-tiles";

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  // The layout saves the browser's time zone on the first visit, then refreshes.
  if (!settings.timezone) return <p className="text-muted-foreground">Setting things up…</p>;

  const { range: requested } = await searchParams;
  const range = isRange(requested) ? requested : "week";
  const today = todayFor(settings.timezone);
  const [data, goals] = await Promise.all([loadProgress(userId, today, range), listGoalViews(userId, settings.timezone, today)]);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Progress</h1>
        <p className="text-muted-foreground">
          {dayLabel(data.bounds.from)} to {dayLabel(data.bounds.to)}
        </p>
      </header>

      <ProgressTabs active="overview" />
      <RangeTabs active={range} />

      {data.empty ? (
        <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">
          Nothing here yet. Check in, plan a day or log a habit, and your progress will show up on this page.
        </p>
      ) : (
        <>
          <SummaryTiles
            totals={data.totals}
            previous={data.previousTotals}
            versus={data.bounds.previousLabel}
            xpTotal={data.xpTotal}
          />
          <ProgressCharts data={data} />
          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <h2 className="text-lg font-bold">Habit grid</h2>
            <HabitGrid grid={data.grid} today={data.bounds.to} />
          </section>
          <GoalsProgress goals={goals} from={data.bounds.from} to={data.bounds.to} />
          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <h2 className="text-lg font-bold">Habits</h2>
            <HabitTable rows={data.habits} />
          </section>
        </>
      )}
    </div>
  );
}
