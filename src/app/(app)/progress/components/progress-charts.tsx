import { ChartTable } from "@/components/charts/chart-table";
import { ColumnChart, type ColumnDatum } from "@/components/charts/column-chart";
import { HeatGrid, type GridCell } from "@/components/charts/heat-grid";
import { LineChart } from "@/components/charts/line-chart";
import { weekStart } from "@/lib/dates";
import { dayInitial, dayLabel, dayMonth, dayNumber } from "@/lib/format-day";
import type { ProgressData } from "@/lib/data/progress";
import { weeklyBuckets, type DayStat } from "@/lib/progress/summary";

/** More days than this are shown as weeks, so the charts stay readable. */
const WEEKLY_ABOVE = 100;
/** The calendar grid shows at most this many days (26 weeks). */
const GRID_MAX_DAYS = 182;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function gridCells(days: DayStat[]): GridCell[] {
  const shown = days.length > GRID_MAX_DAYS ? days.slice(-GRID_MAX_DAYS) : days;
  if (shown.length === 0) return [];
  // Monday = row 0, so pad the first column down to the first day's weekday.
  const lead = (new Date(`${shown[0].day}T00:00:00Z`).getUTCDay() + 6) % 7;
  const pads: GridCell[] = Array.from({ length: lead }, (_, i) => ({ key: `pad-${i}`, state: "pad", detail: "" }));
  const cells = shown.map((d): GridCell => {
    if (d.checkedIn) {
      const extras = [d.mood !== null && `mood ${d.mood} of 5`, d.energy !== null && `energy ${d.energy} of 5`, d.note && `“${d.note}”`].filter(Boolean);
      return { key: d.day, state: "in", detail: `${dayLabel(d.day)}: checked in${extras.length ? ` · ${extras.join(" · ")}` : ""}` };
    }
    return { key: d.day, state: d.tracked ? "out" : "before", detail: `${dayLabel(d.day)}: ${d.tracked ? "no check-in" : "before you started"}` };
  });
  return [...pads, ...cells];
}

function tasksColumns(days: DayStat[]): ColumnDatum[] {
  if (days.length > WEEKLY_ABOVE) {
    return weeklyBuckets(days).map((w) => ({
      key: w.start,
      label: `Week of ${dayMonth(w.start)}`,
      shortLabel: dayMonth(w.start),
      value: w.tasksDone,
      display: plural(w.tasksDone, "task") + " done",
    }));
  }
  return days.map((d) => ({
    key: d.day,
    label: dayLabel(d.day),
    shortLabel: days.length <= 7 ? dayInitial(d.day) : dayNumber(d.day),
    value: d.tracked ? d.tasksDone : null,
    display: `${d.tasksDone} of ${d.tasksPlanned} tasks`,
  }));
}

function habitColumns(days: DayStat[]): ColumnDatum[] {
  const pct = (done: number, due: number) => (due === 0 ? null : Math.round((done / due) * 100));
  if (days.length > WEEKLY_ABOVE) {
    return weeklyBuckets(days).map((w) => {
      const p = pct(w.habitsDone, w.habitsDue);
      return {
        key: w.start,
        label: `Week of ${dayMonth(w.start)}`,
        shortLabel: dayMonth(w.start),
        value: p,
        display: p === null ? "no habits due" : `${p}% (${w.habitsDone} of ${w.habitsDue})`,
      };
    });
  }
  return days.map((d) => {
    const p = d.tracked ? pct(d.habitsDone, d.habitsDue) : null;
    return {
      key: d.day,
      label: dayLabel(d.day),
      shortLabel: days.length <= 7 ? dayInitial(d.day) : dayNumber(d.day),
      value: p,
      display: p === null ? "no habits due" : `${p}% (${d.habitsDone} of ${d.habitsDue})`,
    };
  });
}

function moodSeries(days: DayStat[]) {
  const avg = (values: (number | null)[]) => {
    const real = values.filter((v): v is number => v !== null);
    return real.length === 0 ? null : Math.round((real.reduce((a, b) => a + b, 0) / real.length) * 10) / 10;
  };
  if (days.length > WEEKLY_ABOVE) {
    const weeks = new Map<string, DayStat[]>();
    for (const d of days) weeks.set(weekStart(d.day), [...(weeks.get(weekStart(d.day)) ?? []), d]);
    const entries = [...weeks.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
    return {
      labels: entries.map(([start]) => `Week of ${dayMonth(start)}`),
      shortLabels: entries.map(([start]) => dayMonth(start)),
      mood: entries.map(([, list]) => avg(list.map((d) => d.mood))),
      energy: entries.map(([, list]) => avg(list.map((d) => d.energy))),
      weekly: true,
    };
  }
  return {
    labels: days.map((d) => dayLabel(d.day)),
    shortLabels: days.map((d) => dayMonth(d.day)),
    mood: days.map((d) => d.mood),
    energy: days.map((d) => d.energy),
    weekly: false,
  };
}

/** The four charts of the progress page. Colours: green = done, violet and blue = mood and energy. */
export function ProgressCharts({ data }: { data: ProgressData }) {
  const { days } = data;
  const tasks = tasksColumns(days);
  const habits = habitColumns(days);
  const mood = moodSeries(days);
  const maxTasks = Math.max(1, ...tasks.map((t) => t.value ?? 0));
  const hasMood = mood.mood.some((v) => v !== null) || mood.energy.some((v) => v !== null);
  const gridNote = days.length > GRID_MAX_DAYS ? "The last 26 weeks." : undefined;

  return (
    <>
      <Card title="Showing up" note={gridNote}>
        <HeatGrid
          cells={gridCells(days)}
          ariaLabel="Check-in calendar"
          filledLabel="Checked in"
          emptyLabel="No check-in"
        />
        <ChartTable
          caption="Check-ins by day"
          columns={["Day", "Checked in", "Mood", "Energy", "Note"]}
          rows={days
            .filter((d) => d.tracked)
            .map((d) => [dayLabel(d.day), d.checkedIn ? "Yes" : "No", d.mood?.toString() ?? "–", d.energy?.toString() ?? "–", d.note ?? ""])}
        />
      </Card>

      <Card title="Tasks done" note={tasks.length !== days.length ? "Per week." : "Per day."}>
        <ColumnChart data={tasks} max={maxTasks} maxLabel={String(maxTasks)} color="chart-2" ariaLabel="Tasks done" />
        <ChartTable caption="Tasks done" columns={["Day", "Tasks"]} rows={tasks.map((t) => [t.label, t.display])} />
      </Card>

      <Card title="Habits met" note={habits.length !== days.length ? "Share of daily habits met, per week." : "Share of daily habits met, per day."}>
        <ColumnChart data={habits} max={100} maxLabel="100%" color="chart-2" ariaLabel="Habits met" />
        <ChartTable caption="Habits met" columns={["Day", "Habits met"]} rows={habits.map((h) => [h.label, h.display])} />
      </Card>

      <Card title="Mood and energy" note={mood.weekly ? "Weekly averages, 1 to 5." : "1 to 5, from your check-ins."}>
        {hasMood ? (
          <>
            <LineChart
              labels={mood.labels}
              shortLabels={mood.shortLabels}
              yMin={1}
              yMax={5}
              ariaLabel="Mood and energy"
              series={[
                { key: "mood", name: "Mood", color: "chart-1", values: mood.mood },
                { key: "energy", name: "Energy", color: "chart-4", values: mood.energy },
              ]}
            />
            <ChartTable
              caption="Mood and energy"
              columns={["Day", "Mood", "Energy"]}
              rows={mood.labels.map((l, i) => [l, mood.mood[i]?.toString() ?? "–", mood.energy[i]?.toString() ?? "–"])}
            />
          </>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            Add a mood or energy when you check in and the trend shows up here.
          </p>
        )}
      </Card>
    </>
  );
}
