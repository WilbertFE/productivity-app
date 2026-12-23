"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import { describeMinimum, describeTarget } from "@/lib/habits/describe";
import type { Habit } from "@/lib/habits/types";
import { HabitEditor } from "./habit-editor";

export function HabitsCard({ habits }: { habits: Habit[] }) {
  const router = useRouter();
  // `editing`: undefined = closed, null = new habit, Habit = edit that one
  const [editing, setEditing] = useState<Habit | null | undefined>(undefined);
  const [sessionKey, setSessionKey] = useState(0);

  const open = (habit: Habit | null) => {
    setSessionKey((k) => k + 1); // fresh form state each time
    setEditing(habit);
  };

  async function archive(habit: Habit) {
    try {
      await api(`/api/habits/${habit.id}`, { method: "DELETE" });
      toast.success(`${habit.name} archived`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive the habit");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Habits</CardTitle>
        <CardDescription>Targets and the smaller version used on a minimum day.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {habits.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No habits yet. Add one here, or load your file with <code>npm run habits:seed</code>.
          </p>
        )}
        <ul className="divide-y rounded-lg border">
          {habits.map((h) => {
            const min = h.isCore ? describeMinimum(h) : null;
            return (
              <li key={h.id} className="flex items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    <span className="truncate">{h.name}</span>
                    {h.isCore && <Badge variant="secondary">Core</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {describeTarget(h)}
                    {min ? ` · minimum ${min}` : ""}
                  </p>
                </div>
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Edit ${h.name}`} onClick={() => open(h)}>
                  <Pencil />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Archive ${h.name}`} onClick={() => archive(h)}>
                  <Archive />
                </Button>
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="outline" onClick={() => open(null)}>
          <Plus aria-hidden /> Add a habit
        </Button>
      </CardContent>
      {editing !== undefined && (
        <HabitEditor
          key={sessionKey}
          habit={editing}
          open
          onOpenChange={(o) => {
            if (!o) setEditing(undefined);
          }}
        />
      )}
    </Card>
  );
}
