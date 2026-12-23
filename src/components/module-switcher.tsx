import Link from "next/link";
import { MODULES, type AppModule } from "@/lib/modules";
import { cn } from "@/lib/utils";

/** Segmented control that switches between modules (Productivity, Money, ...). */
export function ModuleSwitcher({ current, className }: { current: AppModule; className?: string }) {
  return (
    <nav aria-label="Modules" className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1", className)}>
      {MODULES.map(({ id, label, icon: Icon, home }) => {
        const active = id === current.id;
        return (
          <Link
            key={id}
            href={home}
            aria-current={active ? "true" : undefined}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors",
              active ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
