import {
  CalendarCheck,
  CalendarClock,
  Flag,
  LayoutDashboard,
  LineChart,
  ListChecks,
  PiggyBank,
  Receipt,
  Settings,
  Target,
  Timer,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// The app is a set of modules. Each one has its own pages, API routes and
// tables. Adding a module (health, study, ...) is one more entry here.

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface AppModule {
  id: "productivity" | "money";
  label: string;
  icon: LucideIcon;
  /** Where the module switcher goes. */
  home: string;
  nav: NavItem[];
}

export const MODULES: AppModule[] = [
  {
    id: "productivity",
    label: "Productivity",
    icon: CalendarCheck,
    home: "/today",
    nav: [
      { href: "/today", label: "Today", icon: CalendarCheck },
      { href: "/habits", label: "Habits", icon: ListChecks },
      { href: "/goals", label: "Goals", icon: Flag },
      { href: "/focus", label: "Focus", icon: Timer },
      { href: "/progress", label: "Progress", icon: LineChart },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
  {
    id: "money",
    label: "Money",
    icon: Wallet,
    home: "/money",
    nav: [
      { href: "/money", label: "Overview", icon: LayoutDashboard },
      { href: "/money/transactions", label: "Spend", icon: Receipt },
      { href: "/money/budgets", label: "Budgets", icon: Target },
      { href: "/money/bills", label: "Bills", icon: CalendarClock },
      { href: "/money/goals", label: "Goals", icon: PiggyBank },
    ],
  },
];

/** The module a URL belongs to. Anything outside /money is Productivity. */
export function moduleFor(pathname: string): AppModule {
  const money = pathname === "/money" || pathname.startsWith("/money/");
  return MODULES.find((m) => m.id === (money ? "money" : "productivity")) ?? MODULES[0];
}

/** The nav item that matches a URL best (longest href wins, so /money does not swallow /money/bills). */
export function activeHref(pathname: string, nav: NavItem[]): string | null {
  const matches = nav.filter((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));
  matches.sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.href ?? null;
}
