import { test } from "node:test";
import assert from "node:assert/strict";
import { isCronRequest } from "./cron-auth";

const secret = "0123456789abcdef0123456789abcdef";

test("only the exact secret is accepted", () => {
  assert.equal(isCronRequest(`Bearer ${secret}`, secret), true);
  assert.equal(isCronRequest("Bearer wrong", secret), false);
  assert.equal(isCronRequest(secret, secret), false);
  assert.equal(isCronRequest(null, secret), false);
});

test("an unset or tiny secret lets nobody in", () => {
  assert.equal(isCronRequest("Bearer undefined", undefined), false);
  assert.equal(isCronRequest("Bearer abc", "abc"), false);
});
