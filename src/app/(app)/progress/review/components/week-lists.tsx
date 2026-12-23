import { CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";
import { dayLabel } from "@/lib/format-day";
import type { TaskTitle } from "@/lib/data/review";

function List({ title, empty, items, icon }: { title: string; empty: string; items: TaskTitle[]; icon: "done" | "open" }) {
  const Icon = icon === "done" ? CheckCircle2 : Circle;
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((t) => (
            <li key={t.id} className="flex items-start gap-2">
              <Icon className={icon === "done" ? "mt-0.5 size-4 shrink-0 text-primary-text" : "mt-0.5 size-4 shrink-0 text-muted-foreground"} aria-hidden />
              <span className="min-w-0 flex-1 break-words">{t.title}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{dayLabel(t.day)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Task titles stay on this device and your own server. They are never sent to the AI. */
export function WeekLists({ done, slipped }: { done: TaskTitle[]; slipped: TaskTitle[] }) {
  return (
    <div className="space-y-4">
      <List title="What got done" empty="No finished tasks this week yet." items={done} icon="done" />
      <List title="What slipped" empty="Nothing slipped. Every planned task for a past day is done." items={slipped} icon="open" />
      {slipped.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Open tasks stay in your list. <Link href="/today" className="font-semibold text-primary-text underline-offset-4 hover:underline">Re-plan them on Today</Link>.
        </p>
      )}
    </div>
  );
}
