"use client";

import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";

interface SaveResult {
  xp: number;
}

/** Confirm the plan (morning, 2 minutes) and switch on the minimum day. */
export function PlanBar({
  day,
  confirmed,
  minimumDay,
  canConfirm,
  allowMinimumDay,
}: {
  day: string;
  confirmed: boolean;
  minimumDay: boolean;
  canConfirm: boolean;
  allowMinimumDay: boolean;
}) {
  const { run, pending } = useMutate();

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      {confirmed ? (
        <p className="flex items-center gap-2 font-bold text-success-text">
          <CheckCircle2 className="size-5" aria-hidden /> Plan confirmed
        </p>
      ) : (
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={pending || !canConfirm}
          onClick={() => run(() => api<SaveResult>("/api/day-plan", { method: "PUT", body: { day, confirm: true } }), "Plan set")}
        >
          Confirm plan
        </Button>
      )}
      {!confirmed && !canConfirm && <p className="text-sm text-muted-foreground">Plan at least one task to confirm.</p>}

      {allowMinimumDay && (
        <div className="flex items-center justify-between gap-4 border-t pt-3">
          <div>
            <Label htmlFor="minimum-day" className="text-base font-semibold">
              Minimum day
            </Label>
            <p className="text-sm text-muted-foreground">Rough start? Do the small version of each core habit and keep the day alive.</p>
          </div>
          <Switch
            id="minimum-day"
            checked={minimumDay}
            disabled={pending}
            onCheckedChange={(checked) => run(() => api("/api/day-plan", { method: "PUT", body: { day, minimumDay: checked } }))}
          />
        </div>
      )}
    </section>
  );
}
