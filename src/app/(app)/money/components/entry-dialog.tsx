"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { Category } from "@/lib/money/types";
import { AmountField, amountOf } from "./amount-field";

type Kind = "expense" | "income" | "transfer";
const KINDS: { kind: Kind; label: string }[] = [
  { kind: "expense", label: "Spent" },
  { kind: "income", label: "Received" },
  { kind: "transfer", label: "Moved" },
];

/** Add what you spent or received, or move money between wallets. Amount first, so it takes seconds. */
export function EntryDialog({
  wallets,
  categories,
  today,
  defaultKind = "expense",
  label = "Add entry",
  variant = "default",
}: {
  wallets: { id: string; name: string }[];
  categories: Category[];
  today: string;
  defaultKind?: Kind;
  label?: string;
  variant?: "default" | "outline" | "secondary";
}) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>(defaultKind);
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");

  const options = categories.filter((c) => !c.archived && c.kind === kind);

  function reset() {
    setAmount("");
    setNote("");
    setCategoryId("");
    setDay(today);
  }

  async function save() {
    const value = amountOf(amount);
    if (value === null) return toast.error("Enter an amount above 0");
    if (!walletId) return toast.error("Pick a wallet");
    if (kind === "transfer" && (!toWalletId || toWalletId === walletId)) return toast.error("Pick two different wallets");
    const ok = await run(() =>
      api("/api/money/transactions", {
        method: "POST",
        body: {
          kind,
          walletId,
          amount: value,
          day,
          ...(kind === "transfer" ? { toWalletId } : categoryId ? { categoryId } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      }),
    );
    if (ok) {
      toast.success(kind === "expense" ? "Spending added" : kind === "income" ? "Income added" : "Moved");
      reset();
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} disabled={wallets.length === 0}>
          <Plus aria-hidden /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add entry</DialogTitle>
          <DialogDescription>Amount first. The rest is optional.</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div role="group" aria-label="Type" className="grid grid-cols-3 gap-2">
            {KINDS.map((k) => (
              <Button
                key={k.kind}
                type="button"
                variant={kind === k.kind ? "default" : "outline"}
                aria-pressed={kind === k.kind}
                onClick={() => {
                  setKind(k.kind);
                  setCategoryId("");
                }}
              >
                {k.label}
              </Button>
            ))}
          </div>

          <AmountField id="entry-amount" label="Amount" value={amount} onChange={setAmount} autoFocus />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="entry-wallet">{kind === "income" ? "Into" : "From"}</Label>
              <NativeSelect id="entry-wallet" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {kind === "transfer" ? (
              <div className="space-y-1.5">
                <Label htmlFor="entry-to">To</Label>
                <NativeSelect id="entry-to" value={toWalletId} onChange={(e) => setToWalletId(e.target.value)}>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="entry-category">Category</Label>
                <NativeSelect id="entry-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">No category</option>
                  {options.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="entry-day">Date</Label>
              <Input id="entry-day" type="date" className="h-11" value={day} max={today} onChange={(e) => setDay(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="entry-note">Note</Label>
              <Input id="entry-note" className="h-11" maxLength={120} placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>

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
