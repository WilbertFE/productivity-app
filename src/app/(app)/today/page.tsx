import { addDays, todayFor } from "@/lib/dates";
import { getCheckInSummary } from "@/lib/data/check-ins";
import { getDayPlan } from "@/lib/data/day-plan";
import { listWeeklyGoalOptions } from "@/lib/data/goals";
import { loadHabitBoard } from "@/lib/data/habit-board";
import { getSettings } from "@/lib/data/settings";
import { listBacklog, listPlanned } from "@/lib/data/tasks";
import { getXpSummary } from "@/lib/data/xp";
import { requireSession } from "@/lib/session";
import { MAX_PLANNED, MAX_PRIORITIES } from "@/lib/tasks/types";
import { BacklogCard } from "./components/backlog-card";
import { CheckInCard } from "./components/check-in-card";
import { DaySwitcher } from "./components/day-switcher";
import { HabitStrip } from "./components/habit-strip";
import { NextActionCard } from "./components/next-action-card";
import { PlanBar } from "./components/plan-bar";
import { ProgressCard } from "./components/progress-card";
import { TaskRow } from "./components/task-row";
import { Timeline } from "./components/timeline";

function dayTitle(day: string) {
  return new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

export default async function TodayPage({ searchParams }: PageProps<"/today">) {
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  // The layout saves the browser's time zone on the first visit, then refreshes.
  if (!settings.timezone) return <p className="text-muted-foreground">Setting things up…</p>;

  const tz = settings.timezone;
  const today = todayFor(tz);
  const planningTomorrow = (await searchParams).day === "tomorrow";
  const day = planningTomorrow ? addDays(today, 1) : today;

  const [planned, backlog, plan, xp, checkIn, weeklyGoals] = await Promise.all([
    listPlanned(userId, day, tz),
    listBacklog(userId, today, tz),
    getDayPlan(userId, day),
    getXpSummary(userId, today),
    getCheckInSummary(userId, today),
    listWeeklyGoalOptions(userId),
  ]);
  // Habits are about today, so they use today's minimum-day setting.
  const todayPlan = planningTomorrow ? await getDayPlan(userId, today) : plan;
  const board = await loadHabitBoard(userId, today, todayPlan.minimumDay);

  // The longest running daily streak, shown next to the level.
  const bestStreak = board.cards.reduce<(typeof board.cards)[number]["streak"] | null>(
    (best, c) => (c.streak.unit === "day" && c.streak.count > (best?.count ?? 0) ? c.streak : best),
    null,
  );

  const priorities = planned.filter((t) => t.isPriority);
  const others = planned.filter((t) => !t.isPriority);
  const doneCount = planned.filter((t) => t.done).length;
  const prioritiesFull = priorities.length >= MAX_PRIORITIES;
  const dayLabel = planningTomorrow ? "tomorrow" : "today";

  const dump = <BacklogCard key="dump" tasks={backlog} planDay={day} plannedCount={planned.length} dayLabel={dayLabel} />;

  const tasks = (
    <section key="tasks" aria-label="Plan" className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Priorities</h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {priorities.length} of {MAX_PRIORITIES}
          </span>
        </div>
        {priorities.length > 0 ? (
          <ul className="space-y-2">
            {priorities.map((t) => (
              <TaskRow key={t.id} task={t} prioritiesFull={prioritiesFull} weeklyGoals={weeklyGoals} />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            Pick up to {MAX_PRIORITIES} tasks that matter most: open a planned task&apos;s menu and choose &ldquo;Make priority&rdquo;.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Also {dayLabel}</h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {planned.length} of {MAX_PLANNED} planned
          </span>
        </div>
        {others.length > 0 ? (
          <ul className="space-y-2">
            {others.map((t) => (
              <TaskRow key={t.id} task={t} prioritiesFull={prioritiesFull} weeklyGoals={weeklyGoals} />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {planned.length === 0 ? `Nothing planned for ${dayLabel} yet. Use “Plan it” on a dumped task.` : "No other tasks."}
          </p>
        )}
      </div>
    </section>
  );

  const timeline = <Timeline key="timeline" tasks={planned} timezone={tz} showNow={!planningTomorrow} />;
  const planBar = (
    <PlanBar
      key="plan"
      day={day}
      confirmed={plan.confirmedAt !== null}
      minimumDay={plan.minimumDay}
      canConfirm={planned.length > 0}
      allowMinimumDay={!planningTomorrow}
    />
  );

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{planningTomorrow ? "Plan tomorrow" : "Today"}</h1>
        <p className="text-muted-foreground">{dayTitle(day)}</p>
      </header>
      <DaySwitcher active={planningTomorrow ? "tomorrow" : "today"} />

      {planningTomorrow ? (
        <>
          <p className="rounded-xl bg-secondary p-4 text-secondary-foreground">
            Evening routine, under 10 minutes: dump everything, plan up to {MAX_PLANNED}, pick {MAX_PRIORITIES} priorities, give them time boxes.
          </p>
          {dump}
          {tasks}
          {timeline}
          {planBar}
        </>
      ) : (
        <>
          <NextActionCard tasks={planned} timezone={tz} />
          <CheckInCard checkIn={checkIn.today} stats={checkIn.stats} />
          <ProgressCard
            done={doneCount + board.done}
            total={planned.length + board.total}
            xpTotal={xp.total}
            xpToday={xp.today}
            streak={bestStreak}
          />
          {tasks}
          <HabitStrip cards={board.cards} done={board.done} total={board.total} />
          {timeline}
          {planBar}
          {dump}
        </>
      )}
    </div>
  );
}
