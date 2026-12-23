// One-off, local: creates the single account. Public sign-up stays disabled in the app.
// Usage: npm run user:create
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { z } from "zod";
import { createAuth } from "../src/lib/auth-factory";
import { createPool } from "../src/lib/pool";

function ask(question: string, hidden = false): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const answer = rl.question(question);
  muted = hidden;
  return answer.then((a) => {
    rl.close();
    if (hidden) process.stdout.write("\n");
    return a;
  });
}

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url || !process.env.BETTER_AUTH_SECRET) {
    console.error("Set MIGRATION_DATABASE_URL (or DATABASE_URL) and BETTER_AUTH_SECRET in .env.local first.");
    process.exit(1);
  }

  const pool = createPool(url, 1);
  try {
    const { rows } = await pool.query<{ n: string }>('select count(*) as n from "user"');
    if (Number(rows[0].n) > 0) {
      console.error("An account already exists. This app is single-user, so nothing was created.");
      process.exit(1);
    }

    const email = z.string().email().parse((await ask("Email: ")).trim());
    const password = z.string().min(10, "Use at least 10 characters").parse(await ask("Password (hidden): ", true));
    const again = await ask("Repeat password: ", true);
    if (again !== password) {
      console.error("Passwords do not match.");
      process.exit(1);
    }

    const auth = createAuth(pool, { allowSignUp: true });
    await auth.api.signUpEmail({ body: { email, password, name: "Me" } });
    console.log("Account created. You can sign in now.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
