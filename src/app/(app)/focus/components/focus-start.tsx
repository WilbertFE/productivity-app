"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { unlockAudio } from "@/lib/focus/alerts";
import { PRESETS, presetOf, sessionConfig, type PresetId } from "@/lib/focus/presets";
import type { FocusResponse } from "@/lib/focus/types";
import type { Task } from "@/lib/tasks/types";
import type { TimerConfig } from "@/lib/validation/settings";
import { NotificationPrompt } from "./notification-prompt";

const NO_TASK = "none";

export function FocusStart({
  tasks,
  initialTaskId,
  timer,
  initialPreset,
}: {
  tasks: Task[];
  initialTaskId: string | null;
  timer: TimerConfig;
  initialPreset: PresetId;
}) {
  const { run, pending } = useMutate();
  const [taskId, setTaskId] = useState(initialTaskId ?? NO_TASK);
  const [preset, setPreset] = useState<PresetId>(initialPreset);
  const [study, setStudy] = useState(true);
  const chosen = sessionConfig(timer, preset);
  // "Custom" appears only when the lengths in Settings are neither preset.
  const options: { id: PresetId; label: string }[] = [
    ...(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((id) => ({ id, label: `${PRESETS[id].focusMin} / ${PRESETS[id].breakMin}` })),
    ...(presetOf(timer) === "saved" ? [{ id: "saved" as const, label: `Custom ${timer.focusMin} / ${timer.breakMin}` }] : []),
  ];

  return (
    <section className="space-y-4 rounded-2xl border-2 border-primary bg-card p-5">
      <div>
        <h2 className="text-xl font-bold">Start a focus block</h2>
        <p className="text-muted-foreground">
          {chosen.focusMin} min focus, {chosen.breakMin} min break, a {chosen.longBreakMin} min break after {chosen.rounds} rounds.
        </p>
      </div>

      <div className="flex gap-2" role="group" aria-label="Timer format">
        {options.map((o) => (
          <Button
            key={o.id}
            type="button"
            variant={preset === o.id ? "default" : "outline"}
            aria-pressed={preset === o.id}
            className="min-w-0 flex-1 tabular-nums"
            onClick={() => setPreset(o.id)}
          >
            {o.label}
          </Button>
        ))}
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

      <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
        <div>
          <Label htmlFor="focus-study">Count as study</Label>
          <p className="text-sm text-muted-foreground">Off: no study time and no XP for this session.</p>
        </div>
        <Switch id="focus-study" checked={study} onCheckedChange={setStudy} />
      </div>

      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() => {
          unlockAudio(); // lets the end-of-block sound play later
          return run(() => api<FocusResponse>("/api/focus-sessions", { method: "POST", body: { taskId: taskId === NO_TASK ? null : taskId, preset, countsAsStudy: study } }));
        }}
      >
        <Play aria-hidden /> Start focus
      </Button>
      <NotificationPrompt />
    </section>
  );
}
