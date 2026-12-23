"use client";

import { Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { GenerateResult, SavedReview } from "@/lib/data/review";

function Block({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <h3 className="font-semibold">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 break-words marker:text-muted-foreground">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

/** The written review, with the button that writes it. Only counts and goal titles go to Google's free Gemini API. */
export function WeekSummary({
  week,
  saved,
  aiReady,
  maxAiRuns,
}: {
  week: string;
  saved: SavedReview;
  aiReady: boolean;
  maxAiRuns: number;
}) {
  const { run, pending } = useMutate();
  const [adding, setAdding] = useState<string | null>(null);
  const summary = saved.summary;
  const limitReached = aiReady && saved.aiRuns >= maxAiRuns;

  async function write() {
    await run(async () => {
      const result = await api<GenerateResult>("/api/review", { method: "POST", body: { week } });
      if (result.skipped === "limit") toast.message(`Already written ${maxAiRuns} times this week. The saved review stays.`);
      if (result.skipped === "too_soon") toast.message("Just written. Give it half a minute before writing again.");
    });
  }

  async function addTask(title: string) {
    setAdding(title);
    try {
      // No day: it lands in the dump on Today, ready to plan.
      await api("/api/tasks", { method: "POST", body: { title: title.slice(0, 200) } });
      toast.success("Added to your Today list");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the task");
    } finally {
      setAdding(null);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Summary</h2>
        {summary && saved.source && (
          <Badge variant="secondary">{saved.source === "gemini" ? "Written by Gemini" : "Basic summary"}</Badge>
        )}
      </div>

      {summary ? (
        <div className="space-y-4">
          <p className="text-lg font-semibold break-words">{summary.headline}</p>
          <Block title="What went well" items={summary.wins} />
          <Block title="What slipped" items={summary.slipped} />
          {summary.nextWeek.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="font-semibold">Next week</h3>
              <ul className="space-y-2">
                {summary.nextWeek.map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 break-words">{t}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0 rounded-lg"
                      disabled={adding !== null}
                      onClick={() => addTask(t)}
                      aria-label={`Add as a task: ${t}`}
                    >
                      <Plus aria-hidden /> Add as a task
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {summary.encouragement && <p className="text-muted-foreground break-words">{summary.encouragement}</p>}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          Nothing written for this week yet. The figures above are always up to date; the summary is written when you ask.
        </p>
      )}

      <div className="space-y-2">
        <Button type="button" size="lg" className="h-12 w-full rounded-xl text-base font-bold sm:w-auto" onClick={write} disabled={pending || limitReached}>
          <Sparkles aria-hidden /> {summary ? "Write again" : "Write my review"}
        </Button>
        {limitReached && <p className="text-sm text-muted-foreground">Written {maxAiRuns} times this week. That is the limit, to protect the free quota.</p>}
        <p className="text-xs text-muted-foreground">
          {aiReady
            ? "Only counts and goal titles are sent to Google's free Gemini API. Task, habit and note text never leave this app."
            : "No Gemini key is set, so this writes the built-in basic summary. Nothing leaves this app."}
        </p>
      </div>
    </section>
  );
}
