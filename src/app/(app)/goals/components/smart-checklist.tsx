import { Check, CircleAlert, Minus } from "lucide-react";
import type { SmartReport, SmartState } from "@/lib/goals/smart";
import { cn } from "@/lib/utils";

const LETTERS = [
  { key: "s", letter: "S", name: "Specific" },
  { key: "m", letter: "M", name: "Measurable" },
  { key: "a", letter: "A", name: "Achievable" },
  { key: "r", letter: "R", name: "Relevant" },
  { key: "t", letter: "T", name: "Time-bound" },
] as const;

const CHIP: Record<SmartState, string> = {
  pass: "border-success bg-success text-success-foreground",
  warn: "border-streak bg-streak/15 text-streak-text",
  fail: "border-border bg-muted text-muted-foreground",
};

const STATE_TEXT: Record<SmartState, string> = { pass: "passes", warn: "has a warning", fail: "needs fixing" };

/** Five letters, one per SMART check. Failing ones block Save; warnings never do. */
export function SmartChecklist({ report, checking }: { report: SmartReport | null; checking: boolean }) {
  return (
    <section aria-label="SMART check" aria-busy={checking} className="space-y-3 rounded-xl border bg-card p-3">
      <h3 className="text-sm font-bold">SMART check</h3>
      <ul className="space-y-2">
        {LETTERS.map(({ key, letter, name }) => {
          const result = report?.[key];
          const state = result?.state ?? "fail";
          const Icon = !result ? Minus : state === "pass" ? Check : state === "warn" ? CircleAlert : Minus;
          return (
            <li key={key} className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg border text-sm font-bold",
                  result ? CHIP[state] : "border-border bg-muted text-muted-foreground",
                )}
                aria-hidden
              >
                {letter}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex items-center gap-1.5 font-semibold">
                  {name}
                  <Icon className="size-4" aria-hidden />
                  <span className="sr-only">{result ? STATE_TEXT[state] : "not checked yet"}</span>
                </p>
                {result && <p className={cn("break-words text-muted-foreground", state === "warn" && "text-streak-text")}>{result.message}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
