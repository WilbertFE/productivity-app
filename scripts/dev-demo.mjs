// Starts the dev server in demo mode: a dummy account and an in-memory
// database, no .env.local needed. Development only (see src/lib/demo.ts).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "dev"], {
  stdio: "inherit",
  env: { ...process.env, DEMO_MODE: "true" },
});
child.on("exit", (code) => process.exit(code ?? 0));
