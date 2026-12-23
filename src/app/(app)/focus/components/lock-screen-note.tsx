import { Info } from "lucide-react";

/** Plain statement of what the timer cannot do when the phone is locked. */
export function LockScreenNote() {
  return (
    <aside className="flex gap-3 rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
      <Info className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="space-y-1.5">
        <p className="font-semibold">What happens when your phone is locked</p>
        <p>
          While the screen is locked, or the browser or tab is closed, this app cannot play a sound or show a notification.
          The timer still keeps the right time, because it works from saved start times, and the alert plays as soon as you open
          this page again.
        </p>
        <p>On iPhone, notifications only work if you add this app to your Home Screen first. Keep the screen on for an alert right on time.</p>
      </div>
    </aside>
  );
}
