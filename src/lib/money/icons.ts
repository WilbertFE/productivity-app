import {
  BookOpen,
  Briefcase,
  Bus,
  Circle,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  PiggyBank,
  ShoppingBag,
  Shirt,
  Smartphone,
  Utensils,
  Wallet,
  Wifi,
  type LucideIcon,
} from "lucide-react";

// Category icons are picked from this fixed list, so the database only stores
// a short key and nothing can ask for an arbitrary icon.

export const CATEGORY_ICONS = {
  circle: Circle,
  home: House,
  food: Utensils,
  transport: Bus,
  study: GraduationCap,
  book: BookOpen,
  internet: Wifi,
  phone: Smartphone,
  laundry: Shirt,
  health: HeartPulse,
  fun: Gamepad2,
  shopping: ShoppingBag,
  gift: Gift,
  work: Briefcase,
  wallet: Wallet,
  saving: PiggyBank,
} as const satisfies Record<string, LucideIcon>;

export type CategoryIconKey = keyof typeof CATEGORY_ICONS;

export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS) as CategoryIconKey[];

export function categoryIcon(key: string): LucideIcon {
  return (CATEGORY_ICONS as Record<string, LucideIcon>)[key] ?? Circle;
}
