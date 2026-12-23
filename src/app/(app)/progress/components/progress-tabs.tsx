import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "overview", label: "Overview", href: "/progress" },
  { key: "review", label: "Weekly review", href: "/progress/review" },
] as const;

/** Overview | Weekly review. Plain links, so each is a real URL. */
export function ProgressTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Progress pages" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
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
