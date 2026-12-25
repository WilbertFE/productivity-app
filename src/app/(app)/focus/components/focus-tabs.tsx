import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "pomodoro", label: "Pomodoro", href: "/focus" },
  { key: "timer", label: "Timer", href: "/focus/timer" },
  { key: "stopwatch", label: "Stopwatch", href: "/focus/stopwatch" },
] as const;

export function FocusTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Focus pages" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "flex h-10 items-center justify-center rounded-lg px-2 text-sm font-semibold transition-colors",
            tab.key === active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
