"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { api } from "@/lib/api-client";
import { useMutate } from "@/hooks/use-mutate";
import type { Task } from "@/lib/tasks/types";

export interface GoalOption {
  id: string;
  title: string;
}

/** Link a task to a weekly goal, so finishing it counts as a step toward that goal. */
export function LinkGoalDialog({
  task,
  goals,
  onOpenChange,
}: {
  task: Task;
  goals: GoalOption[];
  onOpenChange: (open: boolean) => void;
}) {
  const { run, pending } = useMutate();
  const [goalId, setGoalId] = useState(task.weeklyGoalId ?? "");

  async function save(weeklyGoalId: string | null) {
    const ok = await run(() => api(`/api/tasks/${task.id}`, { method: "PATCH", body: { weeklyGoalId } }));
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Link to a goal</DialogTitle>
          <DialogDescription className="break-words">{task.title}</DialogDescription>
        </DialogHeader>
        {goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have no active weekly goals yet. Add one on the Goals page, then link tasks to it.</p>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="link-goal">Weekly goal</Label>
            <NativeSelect id="link-goal" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
              <option value="">Pick a goal…</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
        <DialogFooter className="gap-2">
          {task.weeklyGoalId && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => save(null)}>
              Unlink
            </Button>
          )}
          {goals.length > 0 && (
            <Button type="button" disabled={pending || !goalId} onClick={() => save(goalId)}>
              Save link
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
