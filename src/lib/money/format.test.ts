import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDigits, formatRupiah, formatRupiahCompact, parseRupiah } from "./format";

// Intl uses a non-breaking space after "Rp"; compare with a plain one.
const plain = (s: string) => s.replace(/\u00a0/g, " ");

test("rupiah has no decimals and uses dots", () => {
  assert.equal(plain(formatRupiah(1_250_000)), "Rp 1.250.000");
  assert.equal(plain(formatRupiah(0)), "Rp 0");
  assert.equal(plain(formatRupiah(999.6)), "Rp 1.000");
});

test("negative amounts keep the sign", () => {
  assert.ok(plain(formatRupiah(-45_000)).includes("45.000"));
  assert.ok(plain(formatRupiah(-45_000)).startsWith("-"));
});

test("digits only, for input fields", () => {
  assert.equal(formatDigits(25_000), "25.000");
});

test("compact form for chart axes", () => {
  assert.equal(formatRupiahCompact(250_000), "Rp 250 rb");
  assert.equal(formatRupiahCompact(1_500_000), "Rp 1,5 jt");
  assert.equal(formatRupiahCompact(2_000_000), "Rp 2 jt");
  assert.equal(formatRupiahCompact(800), "Rp 800");
});

test("parsing plain numbers and thousands separators", () => {
  assert.equal(parseRupiah("25000"), 25_000);
  assert.equal(parseRupiah("25.000"), 25_000);
  assert.equal(parseRupiah("1.250.000"), 1_250_000);
  assert.equal(parseRupiah("Rp 25.000"), 25_000);
  assert.equal(parseRupiah("1,500"), 1_500);
});

test("parsing shorthand", () => {
  assert.equal(parseRupiah("25k"), 25_000);
  assert.equal(parseRupiah("25rb"), 25_000);
  assert.equal(parseRupiah("1,5jt"), 1_500_000);
  assert.equal(parseRupiah("1.5jt"), 1_500_000);
  assert.equal(parseRupiah("2jt"), 2_000_000);
});

test("anything else is rejected", () => {
  for (const bad of ["", "abc", "0", "-5000", "12k3", "1.2.3jt", "0,0001k"]) {
    assert.equal(parseRupiah(bad), null, bad);
  }
});
