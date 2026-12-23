import { getSettings } from "@/lib/data/settings";
import { listHabits } from "@/lib/data/habits";
import { requireSession } from "@/lib/session";
import { AppearanceCard } from "./components/appearance-card";
import { HabitsCard } from "./components/habits-card";
import { SignOutButton } from "./components/sign-out-button";
import { TimerCard } from "./components/timer-card";
import { TimezoneCard } from "./components/timezone-card";

export default async function SettingsPage() {
  const { userId } = await requireSession();
  const [settings, habits] = await Promise.all([getSettings(userId), listHabits(userId)]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <AppearanceCard theme={settings.theme} />
      <TimezoneCard timezone={settings.timezone} />
      <TimerCard timer={settings.timer} />
      <HabitsCard habits={habits} />
      <SignOutButton />
    </div>
  );
}
