"use client";

import { useState } from "react";
import { Check, Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHabitLog } from "@/hooks/use-habit-log";
import type { HabitCardData } from "@/lib/habits/board";
import type { Targets } from "@/lib/habits/types";
import { cn } from "@/lib/utils";

function Chips({ amounts, suffix, onAdd, disabled }: { amounts: number[]; suffix: string; onAdd: (n: number) => void; disabled: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {amounts.map((n) => (
        <Button key={n} type="button" variant="secondary" size="sm" disabled={disabled} onClick={() => onAdd(n)}>
          <Plus aria-hidden /> {n} {suffix}
        </Button>
      ))}
    </div>
  );
}

function CustomAmount({ suffix, onAdd, disabled, allowZero = false }: { suffix: string; onAdd: (n: number) => Promise<boolean>; disabled: boolean; allowZero?: boolean }) {
  const [value, setValue] = useState("");
  const n = Number(value);
  const valid = value !== "" && Number.isFinite(n) && (allowZero ? n >= 0 : n > 0);
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (valid && (await onAdd(n))) setValue("");
      }}
    >
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={`Other (${suffix})`}
        aria-label={`Custom amount in ${suffix}`}
        className="h-10 max-w-40"
      />
      <Button type="submit" size="sm" variant="outline" disabled={disabled || !valid}>
        Add
      </Button>
    </form>
  );
}

function UndoButton({ onUndo, disabled }: { onUndo: () => void; disabled: boolean }) {
  return (
    <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onUndo}>
      <Undo2 aria-hidden /> Undo last
    </Button>
  );
}

function SleepForm({ data }: { data: HabitCardData }) {
  const { log, pending } = useHabitLog(data);
  const t = data.habit.target as Targets["sleep"];
  const existing = data.todayLogs[data.todayLogs.length - 1]?.data;
  const [bed, setBed] = useState(existing?.bedTime ?? t.bedBy);
  const [wake, setWake] = useState(existing?.wakeTime ?? t.wakeBy);
  const s = data.status.sleep;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`bed-${data.habit.id}`}>In bed</Label>
          <Input id={`bed-${data.habit.id}`} type="time" className="h-11" value={bed} onChange={(e) => setBed(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`wake-${data.habit.id}`}>Woke up</Label>
          <Input id={`wake-${data.habit.id}`} type="time" className="h-11" value={wake} onChange={(e) => setWake(e.target.value)} />
        </div>
      </div>
      <Button type="button" disabled={pending || !bed || !wake} onClick={() => log({ data: { bedTime: bed, wakeTime: wake } })}>
        {existing ? "Update sleep" : "Save sleep"}
      </Button>
      {s && (
        <ul className="flex flex-wrap gap-2 text-sm font-semibold">
          {[
            { ok: s.inBedByTarget, text: `In bed by ${t.bedBy}` },
            { ok: s.upByTarget, text: `Up by ${t.wakeBy}` },
            { ok: s.enoughHours, text: `${t.minHours} h or more` },
          ].map((c) => (
            <li
              key={c.text}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
                c.ok ? "bg-success/15 text-success-text" : "bg-muted text-muted-foreground",
              )}
            >
              {c.ok && <Check className="size-4" aria-hidden />}
              {c.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The logging controls for one habit, shaped by its type. */
export function HabitControls({ data }: { data: HabitCardData }) {
  const { habit, week } = data;
  const { log, undo, canUndo, pending } = useHabitLog(data);

  switch (habit.type) {
    case "check":
    case "interval":
    case "weekly_count":
      return (
        <div className="space-y-3">
          {week && (
            <ol className="flex gap-1.5" aria-label="This week">
              {week.map((d, i) => (
                <li
                  key={d.day}
                  className={cn(
                    "grid size-8 place-items-center rounded-full text-xs font-bold",
                    d.logged ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground",
                  )}
                  aria-label={`${d.day}: ${d.logged ? "done" : "not done"}`}
                >
                  {"MTWTFSS"[i]}
                </li>
              ))}
            </ol>
          )}
          {canUndo ? (
            <UndoButton onUndo={undo} disabled={pending} />
          ) : (
            <Button type="button" variant="success" disabled={pending} onClick={() => log()}>
              <Check aria-hidden /> {habit.type === "check" ? "Mark done" : "Log today"}
            </Button>
          )}
        </div>
      );

    case "quantity": {
      const unit = (habit.target as Targets["quantity"]).unit ?? "ml";
      return (
        <div className="space-y-2">
          <Chips amounts={[250, 500]} suffix={unit} disabled={pending} onAdd={(n) => log({ value: n })} />
          <CustomAmount suffix={unit} disabled={pending} onAdd={(n) => log({ value: n })} />
          {canUndo && <UndoButton onUndo={undo} disabled={pending} />}
        </div>
      );
    }

    case "duration":
      return (
        <div className="space-y-2">
          <Chips amounts={[5, 15, 30]} suffix="min" disabled={pending} onAdd={(n) => log({ value: n })} />
          <CustomAmount suffix="min" disabled={pending} onAdd={(n) => log({ value: n })} />
          {canUndo && <UndoButton onUndo={undo} disabled={pending} />}
        </div>
      );

    case "limit":
      return (
        <div className="space-y-2">
          <Chips amounts={[15, 30]} suffix="min" disabled={pending} onAdd={(n) => log({ value: n })} />
          <CustomAmount suffix="min" allowZero disabled={pending} onAdd={(n) => log({ value: n })} />
          {canUndo && <UndoButton onUndo={undo} disabled={pending} />}
          {data.status.logged ? null : (
            <p className="text-sm text-muted-foreground">Log 0 if you stayed off today, so the day counts.</p>
          )}
        </div>
      );

    case "daily_ratio": {
      const yes = data.status.logged && data.status.met;
      const no = data.status.logged && !data.status.met;
      return (
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant={yes ? "success" : "outline"} aria-pressed={yes} disabled={pending} onClick={() => log({ value: 1 })}>
            Yes
          </Button>
          <Button type="button" variant={no ? "default" : "outline"} aria-pressed={no} disabled={pending} onClick={() => log({ value: 0 })}>
            Not today
          </Button>
        </div>
      );
    }

    case "sleep":
      return <SleepForm data={data} />;
  }
}
