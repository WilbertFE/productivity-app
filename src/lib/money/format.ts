// Indonesian rupiah. Whole rupiah only (no decimals), shown with dots as
// thousands separators: "Rp 1.250.000". Amounts are always integers.

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** "Rp 1.250.000" (the space after "Rp" is a non-breaking space, so it never wraps). */
export function formatRupiah(amount: number): string {
  return rupiah.format(Math.round(amount));
}

/** The digits only, with dot separators: "1.250.000". For input fields. */
export function formatDigits(amount: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(amount));
}

const trimZero = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/** Short form for chart axes: "Rp 250 rb", "Rp 1,5 jt". */
export function formatRupiahCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}Rp ${trimZero(abs / 1_000_000)} jt`;
  if (abs >= 1_000) return `${sign}Rp ${trimZero(abs / 1_000)} rb`;
  return `${sign}Rp ${abs}`;
}

/**
 * Reads what you type into an amount field. Accepts "25000", "25.000",
 * "Rp 25.000", and shorthand: "25k" / "25rb" (thousand), "1,5jt" / "1.5jt"
 * (million). Without a shorthand, dots and commas are thousands separators.
 * Returns null for anything that is not a positive whole number of rupiah.
 */
export function parseRupiah(input: string): number | null {
  const text = input.toLowerCase().replace(/rp/g, "").replace(/\s+/g, "");
  if (text === "") return null;

  const match = text.match(/^([\d.,]+?)(k|rb|ribu|jt|juta)?$/);
  if (!match) return null;
  const [, digits, suffix] = match;

  let value: number;
  if (suffix) {
    // With a shorthand, a dot or comma is a decimal point: "1,5jt" = 1.5 million.
    const decimal = Number(digits.replace(",", "."));
    if (!Number.isFinite(decimal)) return null;
    value = decimal * (suffix === "jt" || suffix === "juta" ? 1_000_000 : 1_000);
  } else {
    value = Number(digits.replace(/[.,]/g, ""));
  }

  const whole = Math.round(value);
  return Number.isSafeInteger(whole) && whole > 0 && Math.abs(value - whole) < 1e-6 ? whole : null;
}
