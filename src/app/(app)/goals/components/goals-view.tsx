"use client";

import { useMemo, useState } from "react";
import { LayoutGrid, List, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GoalView } from "@/lib/goals/view";
import { MAX_ACTIVE_MONTHLY } from "@/lib/goals/types";
import { cn } from "@/lib/utils";
import { GoalCard } from "./goal-card";
import { GoalFormSheet, type GoalFormTarget } from "./goal-form-sheet";
import { GoalList } from "./goal-list";
import { MatrixGrid } from "./matrix-grid";
import { ProgressDialog } from "./progress-dialog";

type Mode = "matrix" | "list";

/** The Goals screen: add and edit goals, switch between the matrix and the list, log progress. */
export function GoalsView({ goals, today }: { goals: GoalView[]; today: string }) {
  const [mode, setMode] = useState<Mode>("matrix");
  const [form, setForm] = useState<GoalFormTarget | null>(null);
  const [logging, setLogging] = useState<GoalView | null>(null);

  const active = useMemo(() => goals.filter((g) => g.status === "active"), [goals]);
  const done = useMemo(() => goals.filter((g) => g.status !== "active"), [goals]);
  const monthly = active.filter((g) => g.level === "monthly");
  const weekly = active.filter((g) => g.level === "weekly");
  const titles = useMemo(() => new Map(goals.map((g) => [g.id, g.title])), [goals]);
  const titleOf = (id: string | null) => (id ? (titles.get(id) ?? null) : null);

  const openNew = (level: "monthly" | "weekly", parentId: string | null = null) => setForm({ goal: null, level, parentId });
  const openEdit = (goal: GoalView) => setForm({ goal, level: goal.level, parentId: goal.parentId });
  const monthlyFull = monthly.length >= MAX_ACTIVE_MONTHLY;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="View" className="inline-flex rounded-xl border bg-card p-1">
          {(
            [
              ["matrix", "Matrix", LayoutGrid],
              ["list", "List", List],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors",
                mode === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <Button type="button" onClick={() => openNew(monthlyFull && monthly.length > 0 ? "weekly" : "monthly", monthlyFull ? (monthly[0]?.id ?? null) : null)}>
          <Plus aria-hidden /> Add goal
        </Button>
      </div>

      {active.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-dashed p-6">
          <p className="font-semibold">No goals yet.</p>
          <p className="text-muted-foreground">
            Start with one monthly goal: something you can count, with a deadline within a month. Then add weekly steps toward it.
          </p>
          <Button type="button" onClick={() => openNew("monthly")}>
            <Plus aria-hidden /> Add a monthly goal
          </Button>
        </div>
      ) : mode === "matrix" ? (
        <MatrixGrid goals={active} today={today} titleOf={titleOf} onEdit={openEdit} onLog={setLogging} />
      ) : (
        <GoalList
          monthly={monthly}
          weekly={weekly}
          titleOf={titleOf}
          onEdit={openEdit}
          onLog={setLogging}
          onAddWeekly={(parent) => openNew("weekly", parent.id)}
        />
      )}

      {done.length > 0 && (
        <details className="rounded-2xl border bg-card p-4">
          <summary className="cursor-pointer text-lg font-bold">Done and dropped ({done.length})</summary>
          <ul className="mt-3 space-y-3">
            {done.map((g) => (
              <GoalCard key={g.id} goal={g} parentTitle={titleOf(g.parentId)} onEdit={openEdit} onLog={setLogging} />
            ))}
          </ul>
        </details>
      )}

      {form && (
        <GoalFormSheet
          key={`${form.goal?.id ?? "new"}-${form.level}-${form.parentId ?? ""}`}
          target={form}
          today={today}
          monthlyOptions={monthly}
          onOpenChange={(open) => !open && setForm(null)}
        />
      )}
      {logging && <ProgressDialog key={logging.id} goal={logging} onOpenChange={(open) => !open && setLogging(null)} />}
    </div>
  );
}
