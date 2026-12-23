"use client";

import { useState } from "react";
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
import { api } from "@/lib/api-client";
import { useMutate } from "@/hooks/use-mutate";
import type { Task } from "@/lib/tasks/types";

export function TimeBoxDialog({
  task,
  open,
  onOpenChange,
}: {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { run, pending } = useMutate();
  const [start, setStart] = useState(task.start ?? "09:00");
  const [end, setEnd] = useState(task.end ?? "10:00");

  async function save(body: { start: string | null; end: string | null }) {
    if (body.start && body.end && body.end <= body.start) {
      toast.error("The end must be after the start");
      return;
    }
    const ok = await run(() => api(`/api/tasks/${task.id}`, { method: "PATCH", body }));
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Time box</DialogTitle>
          <DialogDescription className="break-words">{task.title}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="box-start">From</Label>
            <Input id="box-start" type="time" step={300} className="h-11" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="box-end">To</Label>
            <Input id="box-end" type="time" step={300} className="h-11" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          {task.start && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => save({ start: null, end: null })}>
              Clear
            </Button>
          )}
          <Button type="button" disabled={pending || !start || !end} onClick={() => save({ start, end })}>
            Save time box
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
