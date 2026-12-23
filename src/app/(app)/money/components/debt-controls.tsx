"use client";

import { useState } from "react";
import { HandCoins, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { AmountField, amountOf } from "./amount-field";

export function DebtDialog() {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<"i_owe" | "owed_to_me">("i_owe");
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [due, setDue] = useState("");

  async function save() {
    const value = amountOf(amount);
    if (!person.trim()) return toast.error("Who is it with?");
    if (value === null) return toast.error("Enter the amount");
    const ok = await run(() =>
      api("/api/money/debts", {
        method: "POST",
        body: { person: person.trim(), direction, amount: value, ...(note.trim() ? { note: note.trim() } : {}), ...(due ? { dueDate: due } : {}) },
      }),
    );
    if (ok) {
      setPerson("");
      setAmount("");
      setNote("");
      setDue("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden /> Add debt
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a debt</DialogTitle>
          <DialogDescription>A simple note of who owes whom. It does not change your wallet balances.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div role="group" aria-label="Direction" className="grid grid-cols-2 gap-2">
            <Button type="button" variant={direction === "i_owe" ? "default" : "outline"} aria-pressed={direction === "i_owe"} onClick={() => setDirection("i_owe")}>
              I owe
            </Button>
            <Button type="button" variant={direction === "owed_to_me" ? "default" : "outline"} aria-pressed={direction === "owed_to_me"} onClick={() => setDirection("owed_to_me")}>
              Owed to me
            </Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="debt-person">Person</Label>
            <Input id="debt-person" className="h-11" maxLength={60} value={person} onChange={(e) => setPerson(e.target.value)} autoFocus />
          </div>
          <AmountField id="debt-amount" label="Amount" value={amount} onChange={setAmount} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="debt-note">What for (optional)</Label>
              <Input id="debt-note" className="h-11" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debt-due">Due (optional)</Label>
              <Input id="debt-due" className="h-11" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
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

/** A part payment, or the rest. The debt settles itself when it reaches zero. */
export function DebtPaymentDialog({ debtId, person, remaining, direction }: { debtId: string; person: string; remaining: number; direction: "i_owe" | "owed_to_me" }) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");

  async function save(value: number | null) {
    if (value === null) return toast.error("Enter an amount above 0");
    const ok = await run(() => api(`/api/money/debts/${debtId}/payments`, { method: "POST", body: { amount: value } }));
    if (ok) {
      setAmount("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`Record a payment with ${person}`}>
          <HandCoins aria-hidden /> {direction === "i_owe" ? "I paid" : "They paid"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{direction === "i_owe" ? `Paid ${person}` : `${person} paid you`}</DialogTitle>
          <DialogDescription>Rp {remaining.toLocaleString("id-ID")} is left.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save(amountOf(amount));
          }}
        >
          <AmountField id={`debt-pay-${debtId}`} label="Amount" value={amount} onChange={setAmount} autoFocus />
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => save(remaining)}>
              The rest
            </Button>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UndoDebtPaymentButton({ debtId, paymentId }: { debtId: string; paymentId: string }) {
  const { run, pending } = useMutate();
  return (
    <Button variant="ghost" size="icon-xs" disabled={pending} aria-label="Undo this payment" onClick={() => run(() => api(`/api/money/debts/${debtId}/payments/${paymentId}`, { method: "DELETE" }))}>
      <Undo2 aria-hidden />
    </Button>
  );
}

export function DeleteDebtButton({ id, person }: { id: string; person: string }) {
  const { run, pending } = useMutate();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete debt with ${person}`} disabled={pending}>
          <Trash2 aria-hidden />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this debt?</AlertDialogTitle>
          <AlertDialogDescription>The debt with {person} and its payments are removed. This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={() => run(() => api(`/api/money/debts/${id}`, { method: "DELETE" }))}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
