"use client";

import Link from "next/link";
import { CheckCircle2, Clock, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/hooks/use-mutate";
import { useNowMs } from "@/hooks/use-now";
import { api } from "@/lib/api-client";
import { minutesIntoDay } from "@/lib/dates";
import { pickNextAction } from "@/lib/tasks/next-action";
import type { Task, TaskResult } from "@/lib/tasks/types";

/** The one clear thing to do next. Always the first thing on Today. */
export function NextActionCard({ tasks, timezone }: { tasks: Task[]; timezone: string }) {
  const nowMs = useNowMs();
  const { run, pending } = useMutate();
  const action = pickNextAction(tasks, nowMs ? minutesIntoDay(new Date(nowMs), timezone) : null);

  if (action.kind === "empty") {
    return (
      <section className="rounded-2xl border-2 border-dashed p-5">
        <p className="text-sm font-semibold text-muted-foreground">Next action</p>
        <p className="mt-1 text-xl font-bold">Nothing planned yet</p>
        <p className="mt-1 text-muted-foreground">Dump your tasks below, then plan up to 5 and pick 3 priorities.</p>
      </section>
    );
  }

  if (action.kind === "done") {
    return (
      <section className="rounded-2xl border-2 border-success bg-card p-5">
        <p className="flex items-center gap-2 text-xl font-bold text-success-text">
          <CheckCircle2 className="size-6" aria-hidden /> Everything planned is done
        </p>
        <p className="mt-1 text-muted-foreground">Nice. Log your habits, or rest.</p>
      </section>
    );
  }

  const { task } = action;
  const label =
    action.kind === "current"
      ? "Now"
      : action.kind === "upcoming"
        ? `Up next at ${task.start}`
        : action.late
          ? "Still to do"
          : "Next up";

  return (
    <section className="space-y-4 rounded-2xl border-2 border-primary bg-card p-5">
      <div>
        <p className="text-sm font-bold tracking-wide text-primary-text uppercase">{label}</p>
        <p className="mt-1 text-2xl leading-tight font-bold break-words">{task.title}</p>
        {task.start && task.end && (
          <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
            <Clock className="size-4" aria-hidden /> {task.start} to {task.end}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg" className="flex-1">
          <Link href={`/focus?task=${task.id}`}>
            <Play aria-hidden /> Start focus
          </Link>
        </Button>
        <Button
          type="button"
          size="lg"
          variant="success"
          className="flex-1"
          disabled={pending}
          onClick={() =>
            run(() => api<TaskResult>(`/api/tasks/${task.id}`, { method: "PATCH", body: { done: true } }), task.isPriority ? "Priority done" : "Task done")
          }
        >
          <CheckCircle2 aria-hidden /> Done
        </Button>
      </div>
    </section>
  );
}
