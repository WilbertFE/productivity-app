"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api-client";

export function TimezoneCard({ timezone }: { timezone: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState(timezone ?? "");
  const zones = useMemo(() => {
    const all = Intl.supportedValuesOf("timeZone");
    return timezone && !all.includes(timezone) ? [timezone, ...all] : all;
  }, [timezone]);

  async function save(next: string) {
    setValue(next);
    try {
      await api("/api/settings", { method: "PATCH", body: { timezone: next } });
      toast.success("Time zone saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the time zone");
    }
  }

  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time zone</CardTitle>
        <CardDescription>&ldquo;Today&rdquo; starts and ends at midnight in this zone, on every device.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Select value={value} onValueChange={save}>
          <SelectTrigger className="h-11 w-full" aria-label="Time zone">
            <SelectValue placeholder="Choose a time zone" />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {zones.map((z) => (
              <SelectItem key={z} value={z}>
                {z}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {device && device !== value && (
          <Button type="button" variant="outline" size="sm" onClick={() => save(device)}>
            Use this device ({device})
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
