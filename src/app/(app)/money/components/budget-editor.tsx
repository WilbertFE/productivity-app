"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { Category } from "@/lib/money/types";
import { AmountField, amountOf } from "./amount-field";

/** Sets the monthly limit for a category. Pass `existing` to edit one (the category is then fixed). */
export function BudgetDialog({
  categories,
  existing,
}: {
  /** Expense categories that can still get a budget. */
  categories: Category[];
  existing?: { id: string; categoryId: string; name: string; limit: number };
}) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? categories[0]?.id ?? "");
  const [limit, setLimit] = useState(existing ? String(existing.limit) : "");

  async function save() {
    const value = amountOf(limit);
    if (!categoryId) return toast.error("Pick a category");
    if (value === null) return toast.error("Enter the monthly limit");
    const ok = await run(() => api("/api/money/budgets", { method: "PUT", body: { categoryId, monthlyLimit: value } }));
    if (ok) {
      if (!existing) setLimit("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {existing ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Change ${existing.name} limit`}>
            <Pencil aria-hidden />
          </Button>
        ) : (
          <Button disabled={categories.length === 0}>
            <Plus aria-hidden /> Add budget
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{existing ? `${existing.name} budget` : "Add a budget"}</DialogTitle>
          <DialogDescription>How much you plan to spend on it each cycle.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {!existing && (
            <div className="space-y-1.5">
              <Label htmlFor="budget-category">Category</Label>
              <NativeSelect id="budget-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          <AmountField id="budget-limit" label="Limit per cycle" value={limit} onChange={setLimit} autoFocus />
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RemoveBudgetButton({ id, name }: { id: string; name: string }) {
  const { run, pending } = useMutate();
  return (
    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${name} budget`} disabled={pending} onClick={() => run(() => api(`/api/money/budgets/${id}`, { method: "DELETE" }))}>
      <Trash2 aria-hidden />
    </Button>
  );
}
