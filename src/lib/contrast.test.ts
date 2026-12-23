import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Reads the real colour tokens from globals.css and checks WCAG contrast for
// the text pairings the app uses, in both themes.

const css = readFileSync(join(process.cwd(), "src", "app", "globals.css"), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("\n}", start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2];
  return out;
}

const light = tokens(":root");
const dark = { ...light, ...tokens(".dark") };

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: Rgb) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const mix = (fg: Rgb, bg: Rgb, alpha: number): Rgb => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha)) as Rgb;
function ratio(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [text token, background token, optional tint: a token mixed over the background at 15%]
const TEXT_PAIRS: [string, string, string?][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["success-foreground", "success"],
  ["streak-foreground", "streak"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-accent-foreground", "sidebar-accent"],
  ["primary-text", "background"],
  ["primary-text", "card"],
  ["success-text", "background"],
  ["success-text", "card"],
  ["streak-text", "background"],
  ["streak-text", "card"],
  ["destructive", "background"],
  ["destructive", "card"],
  // badges and chips tinted at 15%
  ["streak-text", "card", "streak"],
  ["success-text", "card", "success"],
  ["primary-text", "card", "primary"],
  ["muted-foreground", "card", "success"],
];

for (const [name, theme] of [
  ["light", light],
  ["dark", dark],
] as const) {
  test(`${name} theme: text pairings reach WCAG AA (4.5:1)`, () => {
    const failures: string[] = [];
    for (const [fg, bg, tint] of TEXT_PAIRS) {
      const bgColor = tint ? mix(rgb(theme[tint]), rgb(theme[bg]), 0.15) : rgb(theme[bg]);
      const r = ratio(rgb(theme[fg]), bgColor);
      if (r < 4.5) failures.push(`${fg} on ${tint ? `${tint}/15 over ` : ""}${bg}: ${r.toFixed(2)}:1`);
    }
    assert.deepEqual(failures, []);
  });
}

test("destructive buttons: white text in light, dark text in dark", () => {
  assert.ok(ratio([255, 255, 255], rgb(light.destructive)) >= 4.5);
  assert.ok(ratio([0, 0, 0], rgb(dark.destructive)) >= 4.5);
});

test("the three meaning colours are exactly the ones in the brief", () => {
  assert.equal(light.primary.toLowerCase(), "#6d28d9");
  assert.equal(light.success.toLowerCase(), "#16a34a");
  assert.equal(light.streak.toLowerCase(), "#b45309");
  assert.equal(dark.primary.toLowerCase(), "#6d28d9");
  assert.equal(dark.success.toLowerCase(), "#16a34a");
  assert.equal(dark.streak.toLowerCase(), "#b45309");
});
