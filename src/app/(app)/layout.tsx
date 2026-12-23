import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Each page also checks the session: layouts do not re-run on client navigation.
  await requireSession();
  return <AppShell>{children}</AppShell>;
}
