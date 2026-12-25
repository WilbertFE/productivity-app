import { AppShell } from "@/components/app-shell";
import { CelebrationProvider } from "@/components/celebration-provider";
import { CountdownWatcher } from "@/components/countdown-watcher";
import { ThemeSync } from "@/components/theme-sync";
import { TimezoneInit } from "@/components/timezone-init";
import { getSettings } from "@/lib/data/settings";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Each page also checks the session: layouts do not re-run on client navigation.
  const { userId } = await requireSession();
  const settings = await getSettings(userId);
  return (
    <CelebrationProvider>
      <AppShell>
        <ThemeSync theme={settings.theme} />
        {settings.timezone === null && <TimezoneInit />}
        <CountdownWatcher />
        {children}
      </AppShell>
    </CelebrationProvider>
  );
}
