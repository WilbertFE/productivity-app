"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { AmountField, amountOf } from "./amount-field";

export function CycleCard({ cycleStartDay, monthlyIncome }: { cycleStartDay: number; monthlyIncome: number }) {
  const { run, pending } = useMutate();
  const [day, setDay] = useState(String(cycleStartDay));
  const [income, setIncome] = useState(monthlyIncome ? String(monthlyIncome) : "");

  async function save() {
    const d = Number(day);
    if (!Number.isInteger(d) || d < 1 || d > 28) return toast.error("Pick a day from 1 to 28");
    const inc = income.trim() === "" ? 0 : amountOf(income, true);
    if (inc === null) return toast.error("Enter your usual income as a number, or leave it empty");
    if (await run(() => api("/api/money/settings", { method: "PATCH", body: { cycleStartDay: d, monthlyIncome: inc } }))) {
      toast.success("Saved");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your money month</CardTitle>
        <CardDescription>
          A cycle runs from the day your allowance arrives to the day before the next one. Day 1 means the calendar month.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="cycle-day">Allowance arrives on day</Label>
          <Input id="cycle-day" className="h-11 max-w-32" type="number" inputMode="numeric" min={1} max={28} value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
        <AmountField id="cycle-income" label="Usual income per cycle (optional)" value={income} onChange={setIncome} allowZero />
        <Button type="button" onClick={save} disabled={pending}>
          Save
        </Button>
      </CardContent>
    </Card>
  );
}
