"use client";

import { useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useCelebrate } from "@/components/celebration-provider";

/**
 * Runs a change against our API, shows XP if it earned any, then refreshes the
 * server-rendered page. Errors (including broken rules like "5 tasks max") are
 * shown as a toast. Resolves to true when it worked.
 */
export function useMutate() {
  const router = useRouter();
  const celebrate = useCelebrate();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    async (fn: () => Promise<{ xp?: number } | void>, label?: string): Promise<boolean> => {
      try {
        const result = await fn();
        if (result && typeof result.xp === "number" && result.xp > 0) celebrate(result.xp, label);
        startTransition(() => router.refresh());
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Something went wrong");
        return false;
      }
    },
    [celebrate, router],
  );

  return { run, pending };
}
