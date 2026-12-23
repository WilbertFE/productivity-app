import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { isDemo } from "./demo";

const env = process.env as Record<string, string | undefined>;
const original = { DEMO_MODE: env.DEMO_MODE, NODE_ENV: env.NODE_ENV };

afterEach(() => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
});

describe("isDemo", () => {
  it("is on only when DEMO_MODE=true outside production", () => {
    env.DEMO_MODE = "true";
    env.NODE_ENV = "development";
    assert.equal(isDemo(), true);
  });

  it("is always off in production, even with DEMO_MODE=true", () => {
    env.DEMO_MODE = "true";
    env.NODE_ENV = "production";
    assert.equal(isDemo(), false);
  });

  it("is off when DEMO_MODE is missing or anything but 'true'", () => {
    env.NODE_ENV = "development";
    delete env.DEMO_MODE;
    assert.equal(isDemo(), false);
    env.DEMO_MODE = "1";
    assert.equal(isDemo(), false);
  });
});
