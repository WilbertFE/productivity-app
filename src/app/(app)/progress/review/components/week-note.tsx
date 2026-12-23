"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";

/** One line of your own about the week. Saved when you tap away. */
export function WeekNote({ week, initial }: { week: string; initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial ?? "");

  async function save() {
    const next = value.trim();
    if (next === saved) return;
    try {
      await api("/api/review", { method: "PATCH", body: { week, note: next || null } });
      setSaved(next);
      toast.success("Note saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the note");
    }
  }

  return (
    <section className="space-y-2 rounded-2xl border bg-card p-4">
      <Label htmlFor="week-note" className="text-lg font-bold">
        Your note
      </Label>
      <Textarea
        id="week-note"
        rows={2}
        maxLength={300}
        placeholder="One line about this week, only for you."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
      />
      <p className="text-xs text-muted-foreground tabular-nums">{value.length} of 300</p>
    </section>
  );
}
