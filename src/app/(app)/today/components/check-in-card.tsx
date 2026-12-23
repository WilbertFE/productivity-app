"use client";

import { CheckCircle2, Hand } from "lucide-react";
import { StreakBadge } from "@/components/streak-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { CheckIn } from "@/lib/checkin/types";
import type { CheckInStats } from "@/lib/checkin/streak";
import { cn } from "@/lib/utils";

interface CheckInResult {
  xp: number;
}

const SCALE = [1, 2, 3, 4, 5] as const;

function ScaleRow({
  label,
  low,
  high,
  value,
  disabled,
  onPick,
}: {
  label: string;
  low: string;
  high: string;
  value: number | null;
  disabled: boolean;
  onPick: (next: number | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-muted-foreground">
          {low} to {high}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {SCALE.map((n) => (
          <Button
            key={n}
            type="button"
            variant={value === n ? "default" : "outline"}
            aria-pressed={value === n}
            aria-label={`${label} ${n} of 5`}
            disabled={disabled}
            // Tapping the chosen one again clears it.
            onClick={() => onPick(value === n ? null : n)}
          >
            {n}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * The "I showed up today" row. One tap checks in; mood, energy and a note are
 * optional extras that save as you pick them. Never shows what was missed.
 */
export function CheckInCard({ checkIn, stats }: { checkIn: CheckIn | null; stats: CheckInStats }) {
  const { run, pending } = useMutate();
  const patch = (body: Record<string, unknown>) =>
    run(() => api("/api/check-in", { method: "PATCH", body }));

  if (!checkIn) {
    return (
      <section
        aria-label="Daily check-in"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"
      >
        <div className="space-y-1">
          <h2 className="text-lg font-bold">Show up today</h2>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted-foreground">One tap. Mood is optional.</p>
            <StreakBadge count={stats.current} unit="day" />
          </div>
        </div>
        <Button
          type="button"
          size="lg"
          disabled={pending}
          onClick={() => run(() => api<CheckInResult>("/api/check-in", { method: "POST", body: {} }), "Checked in")}
        >
          <Hand aria-hidden /> I&apos;m here today
        </Button>
      </section>
    );
  }

  return (
    <section aria-label="Daily check-in" className={cn("space-y-4 rounded-2xl border bg-card p-4")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-lg font-bold text-success-text">
          <CheckCircle2 className="size-5" aria-hidden /> Checked in
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <StreakBadge count={stats.current} unit="day" />
          <span className="text-sm text-muted-foreground tabular-nums">
            Best {stats.longest} · {stats.total} {stats.total === 1 ? "day" : "days"} in all
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <ScaleRow
          label="Mood"
          low="low"
          high="great"
          value={checkIn.mood}
          disabled={pending}
          onPick={(mood) => patch({ mood })}
        />
        <ScaleRow
          label="Energy"
          low="drained"
          high="energised"
          value={checkIn.energy}
          disabled={pending}
          onPick={(energy) => patch({ energy })}
        />
      </div>

      <Input
        // Re-mount when the saved note changes so the field shows what was saved.
        key={checkIn.note ?? ""}
        aria-label="One-line note"
        placeholder="One line about today (optional)"
        maxLength={200}
        defaultValue={checkIn.note ?? ""}
        disabled={pending}
        onBlur={(e) => {
          const next = e.target.value.trim();
          if (next !== (checkIn.note ?? "")) patch({ note: next || null });
        }}
      />

      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => run(() => api("/api/check-in", { method: "DELETE" }))}
      >
        Undo check-in
      </Button>
    </section>
  );
}
