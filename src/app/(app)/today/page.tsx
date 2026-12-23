import { requireSession } from "@/lib/session";

export default async function TodayPage() {
  await requireSession();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Today</h1>
      <p className="mt-2 text-muted-foreground">Coming in a later milestone.</p>
    </>
  );
}
