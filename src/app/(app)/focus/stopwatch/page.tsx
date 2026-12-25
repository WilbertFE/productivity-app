import { requireSession } from "@/lib/session";
import { FocusTabs } from "../components/focus-tabs";
import { Stopwatch } from "./components/stopwatch";

export default async function StopwatchPage() {
  await requireSession();
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Stopwatch</h1>
        <p className="text-muted-foreground">Times anything. Nothing here is saved to your progress.</p>
      </header>
      <FocusTabs active="stopwatch" />
      <Stopwatch />
    </div>
  );
}
