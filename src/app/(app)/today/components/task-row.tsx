"use client";

import { useState } from "react";
import { Bell, Clock, Flag, MoreHorizontal, Star, Trash2, Undo2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { Task, TaskResult } from "@/lib/tasks/types";
import { LinkGoalDialog, type GoalOption } from "./link-goal-dialog";
import { TimeBoxDialog } from "./time-box-dialog";

export function TaskRow({ task, prioritiesFull, weeklyGoals }: { task: Task; prioritiesFull: boolean; weeklyGoals: GoalOption[] }) {
  const { run, pending } = useMutate();
  const reduceMotion = useReducedMotion();
  const [boxOpen, setBoxOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);

  const patch = (body: Record<string, unknown>, label?: string) =>
    run(() => api<TaskResult>(`/api/tasks/${task.id}`, { method: "PATCH", body }), label);

  return (
    <motion.li
      // A small pop when a task becomes done. `initial={false}` means no animation on page load.
      initial={false}
      animate={!reduceMotion && task.done ? { scale: [1, 1.03, 1] } : { scale: 1 }}
      transition={{ duration: 0.3 }}
      className={cn("flex items-center gap-3 rounded-xl border bg-card p-3", task.done && "border-success/50 opacity-80")}
    >
      <Checkbox
        checked={task.done}
        disabled={pending}
        aria-label={`${task.done ? "Mark not done" : "Mark done"}: ${task.title}`}
        className="size-7 rounded-lg data-[state=checked]:border-success data-[state=checked]:bg-success data-[state=checked]:text-success-foreground"
        onCheckedChange={(checked) => patch({ done: checked === true }, task.isPriority ? "Priority done" : "Task done")}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold break-words", task.done && "line-through")}>{task.title}</p>
        {task.start && task.end && (
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
            <Clock className="size-3.5" aria-hidden /> {task.start} to {task.end}
            {task.remindMinutes && !task.done && (
              <span className="ml-2 flex items-center gap-1">
                <Bell className="size-3.5" aria-hidden />
                <span className="sr-only">Reminder </span>
                {task.remindMinutes === 60 ? "1 h" : "30 min"}
              </span>
            )}
          </p>
        )}
        {task.goalTitle && (
          <p className="mt-1 flex items-center gap-1 text-sm text-primary-text">
            <Flag className="size-3.5 shrink-0" aria-hidden /> <span className="min-w-0 break-words">{task.goalTitle}</span>
          </p>
        )}
      </div>
      {task.isPriority && <Badge variant="outline" className="border-primary-text text-primary-text">Priority</Badge>}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Options for ${task.title}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem className="h-10" onSelect={() => setBoxOpen(true)}>
            <Clock /> {task.start ? "Change time box" : "Set time box"}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="h-10"
            disabled={!task.isPriority && prioritiesFull}
            onSelect={() => patch({ isPriority: !task.isPriority })}
          >
            <Star /> {task.isPriority ? "Remove priority" : prioritiesFull ? "Priority (3 already)" : "Make priority"}
          </DropdownMenuItem>
          <DropdownMenuItem className="h-10" onSelect={() => setGoalOpen(true)}>
            <Flag /> {task.weeklyGoalId ? "Change goal" : "Link to goal"}
          </DropdownMenuItem>
          <DropdownMenuItem className="h-10" onSelect={() => patch({ day: null })}>
            <Undo2 /> Back to dump
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="h-10 text-destructive focus:text-destructive"
            onSelect={() => run(() => api(`/api/tasks/${task.id}`, { method: "DELETE" }))}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {goalOpen && <LinkGoalDialog key={task.weeklyGoalId ?? "none"} task={task} goals={weeklyGoals} onOpenChange={setGoalOpen} />}
      {boxOpen && <TimeBoxDialog key={`${task.start}-${task.end}`} task={task} open onOpenChange={setBoxOpen} />}
    </motion.li>
  );
}
