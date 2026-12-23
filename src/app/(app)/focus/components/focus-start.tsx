"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { unlockAudio } from "@/lib/focus/alerts";
import type { FocusResponse } from "@/lib/focus/types";
import type { Task } from "@/lib/tasks/types";
import type { TimerConfig } from "@/lib/validation/settings";
import { NotificationPrompt } from "./notification-prompt";

const NO_TASK = "none";

export function FocusStart({
  tasks,
  initialTaskId,
  timer,
}: {
  tasks: Task[];
  initialTaskId: string | null;
  timer: TimerConfig;
}) {
  const { run, pending } = useMutate();
  const [taskId, setTaskId] = useState(initialTaskId ?? NO_TASK);

  return (
    <section className="space-y-4 rounded-2xl border-2 border-primary bg-card p-5">
      <div>
        <h2 className="text-xl font-bold">Start a focus block</h2>
        <p className="text-muted-foreground">
          {timer.focusMin} min focus, {timer.breakMin} min break, a {timer.longBreakMin} min break after {timer.rounds} rounds.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="focus-task">What are you working on?</Label>
        <Select value={taskId} onValueChange={setTaskId}>
          <SelectTrigger id="focus-task" className="h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_TASK}>No task, just study</SelectItem>
            {tasks.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() => {
          unlockAudio(); // lets the end-of-block sound play later
          return run(() => api<FocusResponse>("/api/focus-sessions", { method: "POST", body: { taskId: taskId === NO_TASK ? null : taskId } }));
        }}
      >
        <Play aria-hidden /> Start focus
      </Button>
      <NotificationPrompt />
    </section>
  );
}
