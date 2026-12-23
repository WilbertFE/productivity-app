"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

/**
 * Renders nothing. On the first visit it saves the browser's time zone to the
 * user's settings so "today" is the same on every device, then refreshes.
 */
export function TimezoneInit() {
  const router = useRouter();
  useEffect(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    api("/api/settings", { method: "PATCH", body: { timezone } })
      .then(() => router.refresh())
      .catch(() => {});
  }, [router]);
  return null;
}
