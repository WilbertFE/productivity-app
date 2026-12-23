"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api-client";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function AppearanceCard({ theme }: { theme: string }) {
  const { theme: current = theme, setTheme } = useTheme();

  async function choose(value: (typeof OPTIONS)[number]["value"]) {
    setTheme(value);
    try {
      await api("/api/settings", { method: "PATCH", body: { theme: value } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the theme");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <Button
            key={value}
            type="button"
            variant={current === value ? "default" : "outline"}
            aria-pressed={current === value}
            onClick={() => choose(value)}
          >
            <Icon aria-hidden /> {label}
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
