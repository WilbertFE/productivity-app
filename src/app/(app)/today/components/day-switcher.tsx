import Link from "next/link";
import { cn } from "@/lib/utils";

/** Today / Tomorrow. Tomorrow is where the evening planning happens. */
export function DaySwitcher({ active }: { active: "today" | "tomorrow" }) {
  const items = [
    { id: "today", label: "Today", href: "/today" },
    { id: "tomorrow", label: "Plan tomorrow", href: "/today?day=tomorrow" },
  ] as const;
  return (
    <nav aria-label="Day" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
      {items.map((i) => (
        <Link
          key={i.id}
          href={i.href}
          aria-current={active === i.id ? "page" : undefined}
          className={cn(
            "flex h-11 items-center justify-center rounded-lg text-sm font-semibold transition-colors",
            active === i.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
