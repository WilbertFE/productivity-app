import { formatMinutes } from "@/lib/habits/describe";
import { levelFor } from "@/lib/rewards";
import { changeOf, type Change, type Totals } from "@/lib/progress/summary";

function ChangeText({ change, versus }: { change: Change | null; versus: string | null }) {
  if (!change || !versus) return null;
  const unit = change.kind === "points" ? " pts" : "";
  const text = change.diff === 0 ? `Same as ${versus}` : `${change.diff > 0 ? "+" : "−"}${Math.abs(change.diff)}${unit} vs ${versus}`;
  // Neutral on purpose: a dip is information, not a scolding.
  return <p className="text-xs text-muted-foreground tabular-nums">{text}</p>;
}

function Tile({ label, value, sub, change, versus }: { label: string; value: string; sub?: string; change: Change | null; versus: string | null }) {
  return (
    <div className="space-y-1 rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      {sub && <p className="text-sm text-muted-foreground tabular-nums">{sub}</p>}
      <ChangeText change={change} versus={versus} />
    </div>
  );
}

/** The headline numbers for the chosen range, each next to the period before it. */
export function SummaryTiles({
  totals,
  previous,
  versus,
  xpTotal,
}: {
  totals: Totals;
  previous: Totals | null;
  versus: string | null;
  /** Leave out to hide the level line (the weekly review does). */
  xpTotal?: number;
}) {
  const level = xpTotal === undefined ? null : levelFor(xpTotal);
  const p = previous;
  return (
    <section aria-label="Summary" className="grid grid-cols-2 gap-3">
      <Tile
        label="Check-ins"
        value={String(totals.checkInDays)}
        sub={`of ${totals.trackedDays} ${totals.trackedDays === 1 ? "day" : "days"}`}
        change={changeOf(totals.checkInDays, p?.checkInDays ?? null, "count")}
        versus={versus}
      />
      <Tile
        label="Tasks done"
        value={String(totals.tasksDone)}
        sub={`of ${totals.tasksPlanned} planned`}
        change={changeOf(totals.tasksDone, p?.tasksDone ?? null, "count")}
        versus={versus}
      />
      <Tile
        label="Habits met"
        value={totals.habitRate === null ? "–" : `${Math.round(totals.habitRate * 100)}%`}
        sub={totals.habitsDue === 0 ? "no habits due" : `${totals.habitsDone} of ${totals.habitsDue} habit-days`}
        change={changeOf(totals.habitRate, p?.habitRate ?? null, "points")}
        versus={versus}
      />
      <Tile
        label="Focus time"
        value={formatMinutes(totals.focusMin)}
        sub="from the study timer"
        change={changeOf(totals.focusMin, p?.focusMin ?? null, "count")}
        versus={versus}
      />
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-4">
        <div>
          <p className="text-sm text-muted-foreground">XP earned</p>
          <p className="text-3xl font-bold tracking-tight tabular-nums">+{totals.xp}</p>
          <ChangeText change={changeOf(totals.xp, p?.xp ?? null, "count")} versus={versus} />
        </div>
        {level && (
          <p className="text-sm text-muted-foreground tabular-nums">
            Level {level.level} · {level.toNext} XP to the next
          </p>
        )}
      </div>
    </section>
  );
}
