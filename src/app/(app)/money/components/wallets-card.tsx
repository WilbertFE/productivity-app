"use client";

import { Archive, ArchiveRestore, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { formatRupiah } from "@/lib/money/format";
import { WALLET_KIND_LABELS, type WalletWithBalance } from "@/lib/money/types";
import { WalletDialog } from "./wallet-dialog";

function WalletRow({ wallet }: { wallet: WalletWithBalance }) {
  const { run, pending } = useMutate();
  return (
    <li className="flex items-center gap-2 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {wallet.name}
          {wallet.archived && <span className="font-normal text-muted-foreground"> · archived</span>}
        </p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {WALLET_KIND_LABELS[wallet.kind]} · {formatRupiah(wallet.balance)}
        </p>
      </div>
      <WalletDialog
        wallet={wallet}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${wallet.name}`}>
            <Pencil aria-hidden />
          </Button>
        }
      />
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={`${wallet.archived ? "Restore" : "Archive"} ${wallet.name}`}
        onClick={() => run(() => api(`/api/money/wallets/${wallet.id}`, { method: "PATCH", body: { archived: !wallet.archived } }))}
      >
        {wallet.archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={`Delete ${wallet.name}`}
        onClick={async () => {
          // A wallet with entries can only be archived; the server says so and we show it.
          if (await run(() => api(`/api/money/wallets/${wallet.id}`, { method: "DELETE" }))) toast.success("Wallet deleted");
        }}
      >
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
}

export function WalletsCard({ wallets }: { wallets: WalletWithBalance[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Wallets</CardTitle>
        <CardDescription>Archived wallets stay in your history but leave the totals and the daily allowance.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {wallets.length > 0 && (
          <ul className="divide-y">
            {wallets.map((w) => (
              <WalletRow key={w.id} wallet={w} />
            ))}
          </ul>
        )}
        <WalletDialog />
      </CardContent>
    </Card>
  );
}
