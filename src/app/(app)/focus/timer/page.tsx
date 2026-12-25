import { requireSession } from "@/lib/session";
import { FocusTabs } from "../components/focus-tabs";
import { Countdown } from "./components/countdown";

export default async function TimerPage() {
  await requireSession();
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Timer</h1>
        <p className="text-muted-foreground">A plain countdown. It does not count as study time.</p>
      </header>
      <FocusTabs active="timer" />
      <Countdown />
    </div>
  );
}
