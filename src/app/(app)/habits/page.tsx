import { requireSession } from "@/lib/session";

export default async function HabitsPage() {
  await requireSession();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Habits</h1>
      <p className="mt-2 text-muted-foreground">Coming in a later milestone.</p>
    </>
  );
}
