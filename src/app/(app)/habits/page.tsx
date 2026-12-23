import Link from "next/link";
import { todayFor } from "@/lib/dates";
import { getDayPlan } from "@/lib/data/day-plan";
import { loadHabitBoard } from "@/lib/data/habit-board";
import { getSettings } from "@/lib/data/settings";
import { requireSession } from "@/lib/session";
import { HabitCard } from "./components/habit-card";

export default async function HabitsPage() {
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  if (!settings.timezone) return <p className="text-muted-foreground">Setting things up…</p>;

  const today = todayFor(settings.timezone);
  const plan = await getDayPlan(userId, today);
  const board = await loadHabitBoard(userId, today, plan.minimumDay);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Habits</h1>
        <p className="text-muted-foreground">
          {board.total === 0 ? "No daily habits yet." : `${board.done} of ${board.total} done today.`} One tap where possible.
        </p>
      </header>

      {plan.minimumDay && (
        <p className="rounded-xl bg-secondary p-4 text-secondary-foreground">
          <strong>Minimum day.</strong> Only core habits count, each with its smaller target. A small win keeps your streak going.
        </p>
      )}

      {board.cards.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-muted-foreground">
          Nothing here yet. Add habits in <Link href="/settings" className="font-semibold text-primary-text underline">Settings</Link>.
        </p>
      ) : (
        <div className="space-y-4">
          {board.cards.map((data) => (
            <HabitCard key={data.habit.id} data={data} minimumDay={plan.minimumDay} />
          ))}
        </div>
      )}
    </div>
  );
}
