import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// Every API route handler must check the session on the server. This stands in
// for "curl every route with no cookie and expect 401" until a database exists.

const API_DIR = path.join(process.cwd(), "src", "app", "api");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return routeFiles(full);
    return name === "route.ts" ? [full] : [];
  });
}

// Better Auth's own catch-all handles its own sessions and rate limits.
const isAuthRoute = (file: string) => file.split(path.sep).join("/").includes("/api/auth/");

// Scheduled jobs have no signed-in user; they must check the shared secret instead.
const isCronRoute = (file: string) => file.split(path.sep).join("/").includes("/api/cron/");

test("there are API routes to check", () => {
  assert.ok(routeFiles(API_DIR).length > 5);
});

test("every exported handler calls requireApiSession before doing anything", () => {
  const problems: string[] = [];
  for (const file of routeFiles(API_DIR)) {
    if (isAuthRoute(file)) continue;
    const source = readFileSync(file, "utf8");
    for (const method of METHODS) {
      const start = source.search(new RegExp(`export\\s+async\\s+function\\s+${method}\\b`));
      if (start === -1) continue;
      // The handler body runs until the next exported function (or the end of the file).
      const rest = source.slice(start + 1);
      const next = rest.search(/export\s+async\s+function\s/);
      const body = next === -1 ? rest : rest.slice(0, next);
      const check = body.indexOf(isCronRoute(file) ? "isCronRequest(" : "requireApiSession(");
      const firstAwait = body.indexOf("await ");
      if (check === -1 || firstAwait < check - 10) {
        problems.push(`${path.relative(process.cwd(), file)}: ${method}`);
      }
    }
  }
  assert.deepEqual(problems, [], "handlers without an early requireApiSession");
});
