"use client";

import { useRef, useState } from "react";
import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { MAX_PLANNED, type Task } from "@/lib/tasks/types";

/** The dump: write everything down, then pull tasks into the plan. */
export function BacklogCard({
  tasks,
  planDay,
  plannedCount,
  dayLabel,
}: {
  tasks: Task[];
  /** the day tasks are added to */
  planDay: string;
  plannedCount: number;
  dayLabel: string;
}) {
  const { run, pending } = useMutate();
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const full = plannedCount >= MAX_PLANNED;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    const ok = await run(() => api("/api/tasks", { method: "POST", body: { title: text } }));
    if (ok) {
      setTitle("");
      inputRef.current?.focus();
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dump</CardTitle>
        <CardDescription>Write every task you can think of. Then pull the few that matter into {dayLabel}.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={add} className="flex gap-2">
          <Input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task…"
            aria-label="New task"
            maxLength={200}
            className="h-11"
          />
          <Button type="submit" size="icon" aria-label="Add task" disabled={pending || !title.trim()}>
            <Plus />
          </Button>
        </form>

        {tasks.length > 0 && (
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-2 rounded-xl border bg-background p-2 pl-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{t.title}</p>
                  {t.day && <p className="text-xs text-muted-foreground">Left over from {t.day}</p>}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={pending || full}
                  title={full ? `${dayLabel} already has ${MAX_PLANNED} tasks` : undefined}
                  onClick={() => run(() => api(`/api/tasks/${t.id}`, { method: "PATCH", body: { day: planDay } }))}
                >
                  <ArrowUp aria-hidden /> Plan it
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Delete ${t.title}`}
                  onClick={() => run(() => api(`/api/tasks/${t.id}`, { method: "DELETE" }))}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {full && tasks.length > 0 && (
          <p className="text-sm text-muted-foreground">{dayLabel} is full ({MAX_PLANNED} tasks). Finish or remove one to add another.</p>
        )}
      </CardContent>
    </Card>
  );
}
