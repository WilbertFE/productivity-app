import { todayFor } from "@/lib/dates";
import { getDayPlan } from "@/lib/data/day-plan";
import { getFocusState } from "@/lib/data/focus";
import { loadHabitBoard } from "@/lib/data/habit-board";
import { getSettings } from "@/lib/data/settings";
import { listPlanned } from "@/lib/data/tasks";
import { requireSession } from "@/lib/session";
import { HabitControls } from "@/components/habit-controls";
import { Progress } from "@/components/ui/progress";
import { FocusStart } from "./components/focus-start";
import { FocusTimer } from "./components/focus-timer";
import { LockScreenNote } from "./components/lock-screen-note";

export default async function FocusPage({ searchParams }: PageProps<"/focus">) {
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  if (!settings.timezone) return <p className="text-muted-foreground">Setting things up…</p>;

  const tz = settings.timezone;
  const today = todayFor(tz);
  const rawTask = (await searchParams).task;
  const requestedTask = typeof rawTask === "string" ? rawTask : null;

  const [{ session, serverNow }, planned, plan] = await Promise.all([getFocusState(userId), listPlanned(userId, today, tz), getDayPlan(userId, today)]);
  const board = await loadHabitBoard(userId, today, plan.minimumDay);
  const study = board.cards.find((c) => c.habit.key === "study");
  const openTasks = planned.filter((t) => !t.done);
  const initialTaskId = openTasks.some((t) => t.id === requestedTask) ? requestedTask : null;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Focus</h1>
        <p className="text-muted-foreground">Finished focus time is added to your study habit automatically.</p>
      </header>

      {session ? (
        <FocusTimer session={session} serverNow={serverNow} />
      ) : (
        <FocusStart tasks={openTasks} initialTaskId={initialTaskId} timer={settings.timer} />
      )}

      <section aria-labelledby="study-title" className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 id="study-title" className="text-lg font-bold">
          Study today
        </h2>
        {study ? (
          <>
            <Progress value={study.status.progress * 100} className="h-3" aria-label="Study progress" />
            <p className="text-sm font-semibold tabular-nums">{study.status.label}</p>
            <p className="text-sm text-muted-foreground">Studied without the timer? Add it by hand:</p>
            <HabitControls data={study} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            To count focus time, give one duration habit the &ldquo;Study&rdquo; role in Settings.
          </p>
        )}
      </section>

      <LockScreenNote />
    </div>
  );
}
