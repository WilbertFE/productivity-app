"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, PiggyBank, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { AmountField, amountOf } from "./amount-field";

export function GoalDialog() {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");

  async function save() {
    const value = amountOf(target);
    if (!name.trim()) return toast.error("Give the goal a name");
    if (value === null) return toast.error("Enter the target amount");
    const ok = await run(() =>
      api("/api/money/goals", { method: "POST", body: { name: name.trim(), targetAmount: value, ...(deadline ? { deadline } : {}) } }),
    );
    if (ok) {
      setName("");
      setTarget("");
      setDeadline("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden /> Add goal
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a savings goal</DialogTitle>
          <DialogDescription>Something you are putting money aside for.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="goal-name">Name</Label>
            <Input id="goal-name" className="h-11" maxLength={60} placeholder="New laptop" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <AmountField id="goal-target" label="Target" value={target} onChange={setTarget} />
          <div className="space-y-1.5">
            <Label htmlFor="goal-deadline">By when (optional)</Label>
            <Input id="goal-deadline" className="h-11" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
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

/** Puts money aside. It leaves the wallet you pick, so your balances stay honest. */
export function ContributeDialog({ goalId, goalName, wallets }: { goalId: string; goalName: string; wallets: { id: string; name: string }[] }) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");

  async function save() {
    const value = amountOf(amount);
    if (value === null) return toast.error("Enter an amount above 0");
    const ok = await run(() => api(`/api/money/goals/${goalId}/contributions`, { method: "POST", body: { walletId, amount: value } }));
    if (ok) {
      setAmount("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={wallets.length === 0} aria-label={`Put money aside for ${goalName}`}>
          <PiggyBank aria-hidden /> Put money aside
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save for {goalName}</DialogTitle>
          <DialogDescription>The money moves out of the wallet you pick and counts toward this goal.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <AmountField id={`contribute-${goalId}`} label="Amount" value={amount} onChange={setAmount} autoFocus />
          <div className="space-y-1.5">
            <Label htmlFor={`contribute-wallet-${goalId}`}>From</Label>
            <NativeSelect id={`contribute-wallet-${goalId}`} value={walletId} onChange={(e) => setWalletId(e.target.value)}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </NativeSelect>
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

export function ArchiveGoalButton({ id, name, archived }: { id: string; name: string; archived: boolean }) {
  const { run, pending } = useMutate();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      disabled={pending}
      aria-label={`${archived ? "Restore" : "Archive"} ${name}`}
      onClick={() => run(() => api(`/api/money/goals/${id}`, { method: "PATCH", body: { archived: !archived } }))}
    >
      {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
    </Button>
  );
}

export function DeleteGoalButton({ id, name }: { id: string; name: string }) {
  const { run, pending } = useMutate();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} disabled={pending}>
          <Trash2 aria-hidden />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
          <AlertDialogDescription>A goal that already has savings cannot be deleted. Archive it instead.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={() => run(() => api(`/api/money/goals/${id}`, { method: "DELETE" }))}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
