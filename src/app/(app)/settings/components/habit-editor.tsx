"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api-client";
import {
  HABIT_ROLES,
  HABIT_TYPES,
  HABIT_TYPE_LABELS,
  habitInputSchema,
  parseMinimum,
  parseTarget,
  supportsMinimum,
  type Habit,
  type HabitType,
} from "@/lib/habits/types";

type Role = "none" | (typeof HABIT_ROLES)[number];
const ROLE_LABELS: Record<Role, string> = {
  none: "None",
  study: "Study (the focus timer adds time here)",
  plan_day: "Plan the day (ticked when you confirm your plan)",
};

const str = (v: unknown, fallback = "") => (v === undefined || v === null ? fallback : String(v));

function initialFields(habit: Habit | null): Record<string, string> {
  const t = habit?.target ?? {};
  const m = habit?.minimum ?? {};
  return {
    amount: str(t.amount, "2000"),
    unit: str(t.unit, "ml"),
    minutes: str(t.minutes, "30"),
    min: str(t.min, "3"),
    max: str(t.max),
    everyDays: str(t.everyDays, "3"),
    bedBy: str(t.bedBy, "22:00"),
    wakeBy: str(t.wakeBy, "06:00"),
    minHours: str(t.minHours, "7"),
    maxMinutes: str(t.maxMinutes, "60"),
    percent: str(t.minRatio !== undefined ? Math.round(Number(t.minRatio) * 100) : 80),
    windowDays: str(t.windowDays, "30"),
    minimumAmount: str(m.amount, "500"),
    minimumMinutes: str(m.minutes, "10"),
  };
}

function buildTarget(type: HabitType, f: Record<string, string>): Record<string, unknown> {
  switch (type) {
    case "check":
      return {};
    case "quantity":
      return { amount: Number(f.amount), unit: f.unit.trim() || "ml" };
    case "duration":
      return { minutes: Number(f.minutes) };
    case "weekly_count":
      return { min: Number(f.min), ...(f.max ? { max: Number(f.max) } : {}) };
    case "interval":
      return { everyDays: Number(f.everyDays) };
    case "sleep":
      return { bedBy: f.bedBy, wakeBy: f.wakeBy, minHours: Number(f.minHours) };
    case "limit":
      return { maxMinutes: Number(f.maxMinutes) };
    case "daily_ratio":
      return { minRatio: Number(f.percent) / 100, windowDays: Number(f.windowDays) };
  }
}

function buildMinimum(type: HabitType, isCore: boolean, f: Record<string, string>) {
  if (!isCore || !supportsMinimum(type)) return null;
  if (type === "quantity") return { amount: Number(f.minimumAmount) };
  if (type === "duration") return { minutes: Number(f.minimumMinutes) };
  return {};
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "number",
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        inputMode={type === "number" ? "decimal" : undefined}
        className="h-11"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function HabitEditor({
  habit,
  open,
  onOpenChange,
}: {
  /** null = create a new habit */
  habit: Habit | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const editing = habit !== null;
  const initialRole: Role = habit?.key && (HABIT_ROLES as readonly string[]).includes(habit.key) ? (habit.key as Role) : "none";

  const [name, setName] = useState(habit?.name ?? "");
  const [type, setType] = useState<HabitType>(habit?.type ?? "check");
  const [role, setRole] = useState<Role>(initialRole);
  const [isCore, setIsCore] = useState(habit?.isCore ?? false);
  const [fields, setFields] = useState(() => initialFields(habit));
  const [saving, setSaving] = useState(false);

  const set = (k: string) => (v: string) => setFields((f) => ({ ...f, [k]: v }));

  async function save() {
    const target = buildTarget(type, fields);
    const minimum = buildMinimum(type, isCore, fields);
    setSaving(true);
    try {
      if (editing) {
        const t = parseTarget(type, target);
        if (!t.success) throw new Error(t.error.issues[0]?.message ?? "Check the target values");
        const m = parseMinimum(type, minimum);
        if (!m.success) throw new Error("Check the minimum value");
        if (!name.trim()) throw new Error("Give the habit a name");
        await api(`/api/habits/${habit.id}`, {
          method: "PATCH",
          body: {
            name: name.trim(),
            isCore,
            target: t.data,
            minimum: m.data,
            // Only touch the role when it was changed; other keys stay as they are.
            ...(role !== initialRole ? { key: role === "none" ? null : role } : {}),
          },
        });
      } else {
        const input = habitInputSchema.safeParse({
          name,
          type,
          target,
          minimum,
          isCore,
          key: role === "none" ? null : role,
        });
        if (!input.success) throw new Error(input.error.issues[0]?.message ?? "Check the values");
        await api("/api/habits", { method: "POST", body: input.data });
      }
      toast.success(editing ? "Habit saved" : "Habit added");
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the habit");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit habit" : "Add a habit"}</DialogTitle>
          <DialogDescription>The type decides how the habit is logged and when it counts as done.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field id="habit-name" label="Name" type="text" value={name} onChange={setName} />

          <div className="space-y-1.5">
            <Label htmlFor="habit-type">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as HabitType)} disabled={editing}>
              <SelectTrigger id="habit-type" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HABIT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {HABIT_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {editing && <p className="text-xs text-muted-foreground">The type cannot change. Archive it and add a new one instead.</p>}
          </div>

          {type === "quantity" && (
            <div className="grid grid-cols-2 gap-3">
              <Field id="h-amount" label="Daily amount" value={fields.amount} onChange={set("amount")} />
              <Field id="h-unit" label="Unit" type="text" value={fields.unit} onChange={set("unit")} />
            </div>
          )}
          {type === "duration" && <Field id="h-minutes" label="Minutes a day" value={fields.minutes} onChange={set("minutes")} />}
          {type === "weekly_count" && (
            <div className="grid grid-cols-2 gap-3">
              <Field id="h-min" label="At least (per week)" value={fields.min} onChange={set("min")} />
              <Field id="h-max" label="Up to (optional)" value={fields.max} onChange={set("max")} />
            </div>
          )}
          {type === "interval" && <Field id="h-every" label="Repeat every (days)" value={fields.everyDays} onChange={set("everyDays")} />}
          {type === "sleep" && (
            <div className="grid grid-cols-3 gap-3">
              <Field id="h-bed" label="In bed by" type="time" value={fields.bedBy} onChange={set("bedBy")} />
              <Field id="h-wake" label="Up by" type="time" value={fields.wakeBy} onChange={set("wakeBy")} />
              <Field id="h-hours" label="Hours" value={fields.minHours} onChange={set("minHours")} />
            </div>
          )}
          {type === "limit" && <Field id="h-limit" label="At most (minutes a day)" value={fields.maxMinutes} onChange={set("maxMinutes")} />}
          {type === "daily_ratio" && (
            <div className="grid grid-cols-2 gap-3">
              <Field id="h-percent" label="Yes on at least (%)" value={fields.percent} onChange={set("percent")} />
              <Field id="h-window" label="Over the last (days)" value={fields.windowDays} onChange={set("windowDays")} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="habit-role">Special role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger id="habit-role" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
            <div>
              <Label htmlFor="habit-core">Core habit</Label>
              <p className="text-xs text-muted-foreground">Still counts on a minimum day, using a smaller version.</p>
            </div>
            <Switch id="habit-core" checked={isCore} onCheckedChange={setIsCore} />
          </div>

          {isCore && type === "quantity" && (
            <Field id="h-min-amount" label="Minimum day amount" value={fields.minimumAmount} onChange={set("minimumAmount")} />
          )}
          {isCore && type === "duration" && (
            <Field id="h-min-minutes" label="Minimum day minutes" value={fields.minimumMinutes} onChange={set("minimumMinutes")} />
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={saving}>
            {editing ? "Save" : "Add habit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
