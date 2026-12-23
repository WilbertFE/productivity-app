"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { addDays } from "@/lib/dates";
import { urgencyNote } from "@/lib/goals/matrix";
import type { SmartReport } from "@/lib/goals/smart";
import type { GoalLevel } from "@/lib/goals/types";
import type { GoalView } from "@/lib/goals/view";
import { SmartChecklist } from "./smart-checklist";

export interface GoalFormTarget {
  /** Set when editing. */
  goal: GoalView | null;
  level: GoalLevel;
  parentId: string | null;
}

const num = (text: string) => (text.trim() === "" ? null : Number(text));

/** Add or edit a goal. The SMART checklist updates as you type, and Save waits until nothing fails. */
export function GoalFormSheet({
  target,
  today,
  monthlyOptions,
  onOpenChange,
}: {
  target: GoalFormTarget;
  today: string;
  /** Active monthly goals a weekly step can belong to. */
  monthlyOptions: GoalView[];
  onOpenChange: (open: boolean) => void;
}) {
  const { run, pending } = useMutate();
  const editing = target.goal;

  const [level, setLevel] = useState<GoalLevel>(editing?.level ?? target.level);
  const [parentId, setParentId] = useState<string>(editing?.parentId ?? target.parentId ?? monthlyOptions[0]?.id ?? "");
  const parent = monthlyOptions.find((m) => m.id === parentId) ?? null;

  const [title, setTitle] = useState(editing?.title ?? "");
  const [unit, setUnit] = useState(editing?.metricUnit ?? "");
  const [targetValue, setTargetValue] = useState(editing ? String(editing.targetValue) : "");
  const [startValue, setStartValue] = useState(editing ? String(editing.startValue) : "0");
  const [hours, setHours] = useState(editing?.effortHoursPerWeek != null ? String(editing.effortHoursPerWeek) : "");
  const [why, setWhy] = useState(editing?.why ?? "");
  const [deadline, setDeadline] = useState(() => {
    if (editing) return editing.deadline;
    if (target.level === "monthly") return addDays(today, 30);
    const wanted = addDays(today, 6);
    const p = monthlyOptions.find((m) => m.id === target.parentId);
    return p && p.deadline < wanted ? p.deadline : wanted;
  });
  const [important, setImportant] = useState(editing?.important ?? true);
  const [override, setOverride] = useState<"auto" | "urgent" | "calm">(
    editing?.urgentOverride === true ? "urgent" : editing?.urgentOverride === false ? "calm" : "auto",
  );

  // The live SMART check: asks the server, so the rules are the same ones Save is held to.
  // The result is tied to the exact input it was made for, so Save never uses a stale one.
  const key = JSON.stringify({
    goalId: editing?.id ?? null,
    level,
    parentId: level === "weekly" ? parentId || null : null,
    title,
    metricUnit: unit,
    targetValue: num(targetValue),
    startValue: num(startValue) ?? 0,
    deadline,
    why: why || null,
    effortHoursPerWeek: num(hours),
  });
  const [result, setResult] = useState<{ key: string; report: SmartReport } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/goals/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: key,
        });
        if (res.ok) setResult({ key, report: (await res.json()) as SmartReport });
      } catch {
        // A newer keystroke replaced this request, or the network dropped; the next check will settle it.
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);
  const report = result?.report ?? null;
  const checking = result?.key !== key;

  const urgentOverride = override === "auto" ? null : override === "urgent";
  const urgency = urgencyNote({ deadline, urgentOverride: null }, today);
  const canSave = !!report?.ok && !checking && !pending && (level === "monthly" || !!parentId);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const common = {
      title: title.trim(),
      metricUnit: unit.trim(),
      targetValue: Number(targetValue),
      startValue: num(startValue) ?? 0,
      deadline,
      why: why.trim() || null,
      effortHoursPerWeek: num(hours),
      important,
      urgentOverride,
    };
    const ok = await run(
      () =>
        editing
          ? api(`/api/goals/${editing.id}`, { method: "PATCH", body: common })
          : api("/api/goals", { method: "POST", body: { ...common, level, parentId: level === "weekly" ? parentId : null } }),
      editing ? undefined : "Goal added",
    );
    if (ok) onOpenChange(false);
  }

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <form onSubmit={save} className="flex min-h-full flex-col">
          <SheetHeader>
            <SheetTitle>{editing ? "Edit goal" : level === "monthly" ? "New monthly goal" : "New weekly step"}</SheetTitle>
            <SheetDescription>Every goal has to be Specific, Measurable and Time-bound before it can be saved.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 px-4 pb-4">
            {!editing && (
              <div className="space-y-1.5">
                <Label htmlFor="goal-level">Kind of goal</Label>
                <NativeSelect id="goal-level" value={level} onChange={(e) => setLevel(e.target.value as GoalLevel)}>
                  <option value="monthly">Monthly goal (up to 3 at a time)</option>
                  <option value="weekly" disabled={monthlyOptions.length === 0}>
                    Weekly step toward a monthly goal
                  </option>
                </NativeSelect>
              </div>
            )}

            {level === "weekly" && !editing && (
              <div className="space-y-1.5">
                <Label htmlFor="goal-parent">Which monthly goal is it for?</Label>
                <NativeSelect id="goal-parent" value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  {monthlyOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="goal-title">What will you do? (Specific)</Label>
              <Input
                id="goal-title"
                className="h-11"
                maxLength={120}
                autoComplete="off"
                placeholder="Finish 3 chapters of the OS textbook"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-target">Target number (Measurable)</Label>
                <Input id="goal-target" className="h-11" inputMode="decimal" autoComplete="off" placeholder="3" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-unit">Counted in</Label>
                <Input id="goal-unit" className="h-11" maxLength={20} autoComplete="off" placeholder="chapters" value={unit} onChange={(e) => setUnit(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-start">Start from</Label>
                <Input id="goal-start" className="h-11" inputMode="decimal" autoComplete="off" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-hours">Hours a week (Achievable)</Label>
                <Input id="goal-hours" className="h-11" inputMode="decimal" autoComplete="off" placeholder="4" value={hours} onChange={(e) => setHours(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-why">Why does it matter? (Relevant)</Label>
              <Input id="goal-why" className="h-11" maxLength={200} autoComplete="off" placeholder="So I pass the exam" value={why} onChange={(e) => setWhy(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-deadline">Deadline (Time-bound)</Label>
              <Input id="goal-deadline" type="date" className="h-11" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              {parent && level === "weekly" && !editing && (
                <p className="text-xs text-muted-foreground">Its monthly goal is due {parent.deadline}.</p>
              )}
            </div>

            <fieldset className="space-y-3 rounded-xl border p-3">
              <legend className="px-1 text-sm font-bold">Eisenhower matrix</legend>
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <Label htmlFor="goal-important">Important</Label>
                  <p className="text-xs text-muted-foreground">Does it move something you care about?</p>
                </div>
                <Switch id="goal-important" checked={important} onCheckedChange={setImportant} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-urgent">Urgent</Label>
                <NativeSelect id="goal-urgent" value={override} onChange={(e) => setOverride(e.target.value as typeof override)}>
                  <option value="auto">Automatic ({urgency})</option>
                  <option value="urgent">Always urgent</option>
                  <option value="calm">Never urgent</option>
                </NativeSelect>
              </div>
            </fieldset>

            <SmartChecklist report={report} checking={checking} />
          </div>

          <SheetFooter className="border-t">
            <Button type="submit" disabled={!canSave}>
              {editing ? "Save changes" : "Add goal"}
            </Button>
            {!canSave && !pending && (
              <p className="text-center text-xs text-muted-foreground">
                {checking ? "Checking…" : report && !report.ok ? "Fix the letters marked above to save." : ""}
              </p>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
