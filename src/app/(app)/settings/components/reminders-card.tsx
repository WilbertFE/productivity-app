"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import { currentSubscription, disablePush, enablePush, pushSupported } from "@/lib/push-client";

type State = "checking" | "unsupported" | "off" | "on";

export function RemindersCard({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const check = pushSupported() ? currentSubscription().then((sub): State => (sub ? "on" : "off")) : Promise.resolve<State>("unsupported");
    check.catch((): State => "off").then(setState);
  }, []);

  async function act(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reminders</CardTitle>
        <CardDescription>A notification 30 minutes or 1 hour before a time-boxed task, even when the app is closed.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {publicKey === null ? (
          <p className="text-sm text-muted-foreground">Reminders are not set up on the server yet.</p>
        ) : state === "unsupported" ? (
          <p className="text-sm text-muted-foreground">This browser cannot receive them here. On iPhone, add the app to your Home Screen first.</p>
        ) : state === "on" ? (
          <>
            <p className="text-sm font-semibold text-success-text">On for this device.</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const { sent } = await api<{ sent: number }>("/api/push-subscriptions/test", { method: "POST" });
                    if (sent === 0) throw new Error("It could not be sent. Turn reminders off and on again.");
                    toast.success("Test sent");
                  })
                }
              >
                <Send aria-hidden /> Send test
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => act(async () => { await disablePush(); setState("off"); })}>
                <BellOff aria-hidden /> Turn off
              </Button>
            </div>
          </>
        ) : (
          <Button type="button" disabled={busy || state === "checking"} onClick={() => act(async () => { await enablePush(publicKey); setState("on"); })}>
            <Bell aria-hidden /> Turn on for this device
          </Button>
        )}
        <p className="text-sm text-muted-foreground">Turn it on once on each device. Task titles show on the lock screen.</p>
      </CardContent>
    </Card>
  );
}
