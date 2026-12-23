import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { SignInForm } from "./components/sign-in-form";

export default async function SignInPage() {
  // A valid session goes straight to the app; a stale cookie stays here.
  if (await getSession()) redirect("/today");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-muted-foreground">Sign in to plan your day.</p>
      </div>
      <SignInForm />
    </main>
  );
}
