import { requireSession } from "@/lib/session";

export default async function SettingsPage() {
  await requireSession();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <p className="mt-2 text-muted-foreground">Coming in a later milestone.</p>
    </>
  );
}
