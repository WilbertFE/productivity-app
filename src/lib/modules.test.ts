import { test } from "node:test";
import assert from "node:assert/strict";
import { MODULES, activeHref, moduleFor } from "./modules";

test("URLs under /money belong to Money, everything else to Productivity", () => {
  assert.equal(moduleFor("/money").id, "money");
  assert.equal(moduleFor("/money/bills").id, "money");
  assert.equal(moduleFor("/today").id, "productivity");
  assert.equal(moduleFor("/settings").id, "productivity");
  assert.equal(moduleFor("/moneyball").id, "productivity");
});

test("the Money overview does not light up on its sub pages", () => {
  const money = MODULES.find((m) => m.id === "money")!;
  assert.equal(activeHref("/money", money.nav), "/money");
  assert.equal(activeHref("/money/bills", money.nav), "/money/bills");
  assert.equal(activeHref("/money/report", money.nav), "/money");
});

test("every module has a home that is one of its own nav items", () => {
  for (const m of MODULES) assert.ok(m.nav.some((n) => n.href === m.home), m.id);
});
