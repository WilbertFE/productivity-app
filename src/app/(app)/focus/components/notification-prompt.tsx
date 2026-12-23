"use client";

import { useReducer, useSyncExternalStore } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notificationState } from "@/lib/focus/alerts";

const subscribe = () => () => {};

/** Asks for notification permission, only when the browser supports it and nothing was decided yet. */
export function NotificationPrompt() {
  const permission = useSyncExternalStore(subscribe, notificationState, () => "unsupported" as const);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  if (permission !== "default") return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await Notification.requestPermission();
        rerender();
      }}
    >
      <Bell aria-hidden /> Allow notifications
    </Button>
  );
}
