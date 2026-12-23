"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { GoalView } from "@/lib/goals/view";

/** Add to a goal's current value. A negative number corrects a mistake. */
export function ProgressDialog({ goal, onOpenChange }: { goal: GoalView; onOpenChange: (open: boolean) => void }) {
  const { run, pending } = useMutate();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const value = Number(amount);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!amount.trim() || !Number.isFinite(value) || value === 0) {
      toast.error("Add a number other than 0");
      return;
    }
    const ok = await run(
      () => api(`/api/goals/${goal.id}/progress`, { method: "POST", body: { amount: value, note: note.trim() || null } }),
      "Goal progress",
    );
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Log progress</DialogTitle>
            <DialogDescription className="break-words">
              {goal.title}: {goal.current} of {goal.targetValue} {goal.metricUnit}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="goal-amount">How many {goal.metricUnit} did you add?</Label>
            <Input
              id="goal-amount"
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              className="h-11"
              placeholder="For example 1 (or -1 to fix a mistake)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goal-note">Note (optional)</Label>
            <Input id="goal-note" maxLength={120} className="h-11" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !amount.trim()}>
              Save progress
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
