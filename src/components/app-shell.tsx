"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { ModuleSwitcher } from "@/components/module-switcher";
import { activeHref, moduleFor } from "@/lib/modules";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = moduleFor(pathname);
  const active = activeHref(pathname, current.nav);

  return (
    <div className="min-h-dvh md:pl-60">
      {/* Desktop side rail */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-3 border-r bg-sidebar p-4 md:flex">
        <ModuleSwitcher current={current} className="grid-flow-row" />
        <nav aria-label={current.label} className="flex flex-col gap-1">
          {current.nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active === href ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors",
                active === href
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        {current.id !== "productivity" && (
          <Link
            href="/settings"
            className="mt-auto flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
          >
            <Settings className="size-5" aria-hidden />
            App settings
          </Link>
        )}
      </aside>

      {/* Mobile header: module switcher + app settings */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b bg-background/95 px-4 py-2 md:hidden">
        <ModuleSwitcher current={current} className="flex-1" />
        <Link
          href="/settings"
          aria-label="App settings"
          className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
        >
          <Settings className="size-5" aria-hidden />
        </Link>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-28 md:pb-10">{children}</main>

      {/* Mobile bottom nav */}
      <nav
        aria-label={current.label}
        className="fixed inset-x-0 bottom-0 z-40 grid auto-cols-fr grid-flow-col border-t bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {current.nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active === href ? "page" : undefined}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors",
              active === href ? "text-primary-text" : "text-muted-foreground",
            )}
          >
            <Icon className="size-6" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
