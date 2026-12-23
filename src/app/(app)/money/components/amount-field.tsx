"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah, parseRupiah } from "@/lib/money/format";

/**
 * An amount in rupiah. Type 25000, 25.000, 25k or 1,5jt: the line under the
 * field shows what it understood, so there is never a surprise.
 */
export function AmountField({
  id,
  label,
  value,
  onChange,
  autoFocus,
  allowZero,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  autoFocus?: boolean;
  /** For fields where 0 is a fine answer (an opening balance). */
  allowZero?: boolean;
}) {
  const parsed = amountOf(value, allowZero);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="h-11"
        inputMode="text"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="25k or 25.000"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="min-h-5 text-sm text-muted-foreground tabular-nums">
        {parsed !== null ? formatRupiah(parsed) : value.trim() ? "Try 25000, 25k or 1,5jt" : "Whole rupiah. 25k means 25.000."}
      </p>
    </div>
  );
}

/** The number in an amount field, or null while it is empty or unreadable. 0 only counts when allowed. */
export function amountOf(value: string, allowZero = false): number | null {
  const text = value.trim();
  if (allowZero && /^0+$/.test(text)) return 0;
  return parseRupiah(text);
}
