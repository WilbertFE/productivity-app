"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/** Applies the theme saved in settings once per page load, so devices agree. */
export function ThemeSync({ theme }: { theme: string }) {
  const { setTheme } = useTheme();
  useEffect(() => {
    setTheme(theme);
  }, [theme, setTheme]);
  return null;
}
