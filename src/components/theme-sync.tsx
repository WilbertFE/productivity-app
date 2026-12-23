"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

// Module-level, so it resets only on a full page load (not on client navigation).
let applied = false;

/**
 * Applies the theme saved in settings once per page load, so devices agree.
 *
 * It must not run again afterwards: `theme` is the value the server rendered
 * when the page loaded, so re-applying it later (for example when next-themes
 * hands out a new `setTheme`) would undo a theme you just picked.
 */
export function ThemeSync({ theme }: { theme: string }) {
  const { setTheme } = useTheme();

  useEffect(() => {
    if (applied) return;
    applied = true;
    setTheme(theme);
  }, [theme, setTheme]);

  return null;
}
