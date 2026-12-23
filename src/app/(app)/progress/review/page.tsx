import { loadWeekReview } from "@/lib/data/review";
import { getSettings } from "@/lib/data/settings";
import { isValidDay } from "@/lib/dates";
import { requireSession } from "@/lib/session";
import { ProgressTabs } from "../components/progress-tabs";
import { SummaryTiles } from "../components/summary-tiles";
import { WeekGoals } from "./components/week-goals";
import { WeekLists } from "./components/week-lists";
import { WeekNote } from "./components/week-note";
import { WeekSummary } from "./components/week-summary";
import { WeekSwitcher } from "./components/week-switcher";

export default async function WeeklyReviewPage({ searchParams }: PageProps<"/progress/review">) {
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  // The layout saves the browser's time zone on the first visit, then refreshes.
  if (!settings.timezone) return <p className="text-muted-foreground">Setting things up…</p>;

  const { week } = await searchParams;
  const asked = typeof week === "string" && isValidDay(week) ? week : undefined;
  const review = await loadWeekReview(userId, settings.timezone, asked);
  const { stats } = review;
  const { range } = stats;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Progress</h1>
        <p className="text-muted-foreground">A calm look back at the week, and one small step forward.</p>
      </header>

      <ProgressTabs active="review" />
      <WeekSwitcher range={range} />

      {stats.quiet ? (
        <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">
          Nothing was recorded in this week. A check-in, a task or a habit log is enough to start.
        </p>
      ) : (
        <SummaryTiles totals={stats.totals} previous={stats.previous} versus={range.partial ? "the same days last week" : "last week"} />
      )}

      <WeekSummary week={range.start} saved={review.saved} aiReady={review.aiReady} maxAiRuns={review.maxAiRuns} />
      {!stats.quiet && <WeekLists done={review.done} slipped={review.slipped} />}
      <WeekGoals goals={stats.goals} reached={stats.reached} />
      <WeekNote key={range.start} week={range.start} initial={review.saved.note} />
    </div>
  );
}
