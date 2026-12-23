"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import type { Category } from "@/lib/money/types";
import { AmountField, amountOf } from "./amount-field";

interface WalletOption {
  id: string;
  name: string;
}

/** One tap when the bill knows its wallet; otherwise ask which wallet it was paid from. */
export function PayBillButton({ billId, billName, walletId, wallets }: { billId: string; billName: string; walletId: string | null; wallets: WalletOption[] }) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(wallets[0]?.id ?? "");

  const pay = (wallet?: string) =>
    run(() => api(`/api/money/bills/${billId}/pay`, { method: "POST", body: wallet ? { walletId: wallet } : {} }));

  if (walletId) {
    return (
      <Button size="sm" disabled={pending} onClick={() => pay()} aria-label={`Mark ${billName} paid`}>
        <Check aria-hidden /> Mark paid
      </Button>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={wallets.length === 0} aria-label={`Mark ${billName} paid`}>
          <Check aria-hidden /> Mark paid
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Paid {billName}</DialogTitle>
          <DialogDescription>Which wallet did it come out of?</DialogDescription>
        </DialogHeader>
        <NativeSelect aria-label="Wallet" value={pick} onChange={(e) => setPick(e.target.value)}>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </NativeSelect>
        <DialogFooter>
          <Button disabled={pending} onClick={async () => { if (await pay(pick)) setOpen(false); }}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Undo a payment: removes the expense it created. */
export function UndoPaymentButton({ paymentId, billName }: { paymentId: string; billName: string }) {
  const { run, pending } = useMutate();
  return (
    <Button variant="ghost" size="sm" disabled={pending} aria-label={`Undo payment of ${billName}`} onClick={() => run(() => api(`/api/money/transactions/${paymentId}`, { method: "DELETE" }))}>
      <Undo2 aria-hidden /> Undo
    </Button>
  );
}

export function BillDialog({
  categories,
  wallets,
  bill,
}: {
  categories: Category[];
  wallets: WalletOption[];
  bill?: { id: string; name: string; amount: number; dueDay: number; categoryId: string | null; walletId: string | null };
}) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [dueDay, setDueDay] = useState(bill ? String(bill.dueDay) : "");
  const [categoryId, setCategoryId] = useState(bill?.categoryId ?? "");
  const [walletId, setWalletId] = useState(bill?.walletId ?? "");

  async function save() {
    const value = amountOf(amount);
    const day = Number(dueDay);
    if (!name.trim()) return toast.error("Give the bill a name");
    if (value === null) return toast.error("Enter the amount");
    if (!Number.isInteger(day) || day < 1 || day > 31) return toast.error("Due day is 1 to 31");
    const body = { name: name.trim(), amount: value, dueDay: day, categoryId: categoryId || (bill ? null : undefined), walletId: walletId || (bill ? null : undefined) };
    const ok = await run(() =>
      bill ? api(`/api/money/bills/${bill.id}`, { method: "PATCH", body }) : api("/api/money/bills", { method: "POST", body }),
    );
    if (ok) {
      if (!bill) {
        setName("");
        setAmount("");
        setDueDay("");
      }
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {bill ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${bill.name}`}>
            <Pencil aria-hidden />
          </Button>
        ) : (
          <Button>
            <Plus aria-hidden /> Add bill
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{bill ? "Edit bill" : "Add a bill"}</DialogTitle>
          <DialogDescription>Something you pay every month, like rent or internet.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="bill-name">Name</Label>
            <Input id="bill-name" className="h-11" maxLength={60} placeholder="Boarding house rent" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <AmountField id="bill-amount" label="Amount" value={amount} onChange={setAmount} />
          <div className="space-y-1.5">
            <Label htmlFor="bill-day">Due on day of the month</Label>
            <Input id="bill-day" className="h-11" type="number" inputMode="numeric" min={1} max={31} placeholder="1 to 31" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
            <p className="text-sm text-muted-foreground">29 to 31 means the last day in shorter months.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bill-category">Category</Label>
              <NativeSelect id="bill-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bill-wallet">Usually paid from</Label>
              <NativeSelect id="bill-wallet" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                <option value="">Ask me each time</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </NativeSelect>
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

export function DeleteBillButton({ id, name }: { id: string; name: string }) {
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
          <AlertDialogDescription>Past payments stay in your spending. Only the reminder goes away.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={() => run(() => api(`/api/money/bills/${id}`, { method: "DELETE" }))}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
