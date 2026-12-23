"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api-client";
import { timerSchema, type TimerConfig } from "@/lib/validation/settings";

const FIELDS = [
  { name: "focusMin", label: "Focus (min)" },
  { name: "breakMin", label: "Short break (min)" },
  { name: "longBreakMin", label: "Long break (min)" },
  { name: "rounds", label: "Rounds before long break" },
] as const;

export function TimerCard({ timer }: { timer: TimerConfig }) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(FIELDS.map((f) => [f.name, String(timer[f.name])])),
  );
  const [saving, setSaving] = useState(false);

  async function save() {
    const parsed = timerSchema.safeParse({
      method: "pomodoro",
      ...Object.fromEntries(FIELDS.map((f) => [f.name, Number(values[f.name])])),
    });
    if (!parsed.success) {
      toast.error("Use whole numbers: focus 1-180, short break 1-60, long break 1-90, rounds 1-12");
      return;
    }
    setSaving(true);
    try {
      await api("/api/settings", { method: "PATCH", body: { timer: parsed.data } });
      toast.success("Timer saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the timer");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Focus timer</CardTitle>
        <CardDescription>Pomodoro lengths. Grow the focus block toward 50 minutes when you are ready.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <div key={f.name} className="space-y-1.5">
              <Label htmlFor={`timer-${f.name}`}>{f.label}</Label>
              <Input
                id={`timer-${f.name}`}
                type="number"
                inputMode="numeric"
                min={1}
                className="h-11"
                value={values[f.name]}
                onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <Button type="button" onClick={save} disabled={saving}>
          Save timer
        </Button>
      </CardContent>
    </Card>
  );
}
