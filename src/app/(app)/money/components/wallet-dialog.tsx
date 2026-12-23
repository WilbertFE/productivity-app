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
import { WALLET_KINDS, WALLET_KIND_LABELS, type Wallet } from "@/lib/money/types";
import { AmountField, amountOf } from "./amount-field";

/** Add a wallet, or (with `wallet`) rename it and fix its starting balance. */
export function WalletDialog({
  wallet,
  trigger,
}: {
  wallet?: Wallet;
  trigger?: React.ReactNode;
}) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(wallet?.name ?? "");
  const [kind, setKind] = useState<Wallet["kind"]>(wallet?.kind ?? "cash");
  const [opening, setOpening] = useState(wallet ? String(wallet.openingBalance) : "");

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) return toast.error("Give the wallet a name");
    const text = opening.trim();
    const negative = text.startsWith("-");
    const value = text === "" ? 0 : amountOf(negative ? text.slice(1) : text, true);
    if (value === null) return toast.error("Enter the starting balance as a number, or leave it empty");
    const openingBalance = negative ? -value : value;
    const body = { name: trimmed, kind, openingBalance };
    const ok = await run(() =>
      wallet
        ? api(`/api/money/wallets/${wallet.id}`, { method: "PATCH", body })
        : api("/api/money/wallets", { method: "POST", body }),
    );
    if (ok) {
      if (!wallet) {
        setName("");
        setOpening("");
      }
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <Plus aria-hidden /> Add wallet
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{wallet ? "Edit wallet" : "Add a wallet"}</DialogTitle>
          <DialogDescription>A place your money sits: cash, a bank account or an e-wallet.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="wallet-name">Name</Label>
            <Input id="wallet-name" className="h-11" maxLength={40} placeholder="Cash, Bank, GoPay..." value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wallet-kind">Type</Label>
            <NativeSelect id="wallet-kind" value={kind} onChange={(e) => setKind(e.target.value as Wallet["kind"])}>
              {WALLET_KINDS.map((k) => (
                <option key={k} value={k}>
                  {WALLET_KIND_LABELS[k]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <AmountField id="wallet-opening" label={wallet ? "Starting balance" : "Money in it now"} value={opening} onChange={setOpening} allowZero />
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
