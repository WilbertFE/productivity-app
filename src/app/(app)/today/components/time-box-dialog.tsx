"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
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
import { notificationState } from "@/lib/focus/alerts";
import { REMIND_OPTIONS, type RemindMinutes, type Task } from "@/lib/tasks/types";

const REMIND_LABELS: Record<RemindMinutes, string> = { 30: "30 min", 60: "1 hour" };
const subscribe = () => () => {};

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
  const [remind, setRemind] = useState<RemindMinutes | null>(task.remindMinutes);
  const permission = useSyncExternalStore(subscribe, notificationState, () => "unsupported" as const);

  async function save(body: { start: string | null; end: string | null; remindMinutes?: RemindMinutes | null }) {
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
        <div className="space-y-1.5">
          <p className="text-sm font-medium" id="remind-label">Remind me before</p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="remind-label">
            {[...REMIND_OPTIONS, null].map((m) => (
              <Button key={m ?? "off"} type="button" variant={remind === m ? "default" : "outline"} aria-pressed={remind === m} onClick={() => setRemind(m)}>
                {m === null ? "Off" : REMIND_LABELS[m]}
              </Button>
            ))}
          </div>
          {remind !== null && permission !== "granted" && (
            <p className="text-sm text-muted-foreground">
              Notifications are not on for this device yet.{" "}
              <Link href="/settings" className="font-semibold text-primary-text underline">
                Turn them on in Settings
              </Link>
            </p>
          )}
        </div>
        <DialogFooter className="gap-2">
          {task.start && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => save({ start: null, end: null })}>
              Clear
            </Button>
          )}
          <Button type="button" disabled={pending || !start || !end} onClick={() => save({ start, end, remindMinutes: remind })}>
            Save time box
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
