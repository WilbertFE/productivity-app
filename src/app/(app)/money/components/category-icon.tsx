import { createElement } from "react";
import { categoryIcon } from "@/lib/money/icons";
import { cn } from "@/lib/utils";

/** A category's icon in a soft tile. The icon is decoration: the name always sits next to it. */
export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground", className)}>
      {createElement(categoryIcon(name), { className: "size-5" })}
    </span>
  );
}
