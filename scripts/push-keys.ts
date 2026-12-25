// Creates the keys for task reminders and appends them to .env.local without
// printing them. Usage: npm run push:keys
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { generateVAPIDKeys } from "web-push";

const file = ".env.local";
const current = existsSync(file) ? readFileSync(file, "utf8") : "";
const has = (name: string) => new RegExp(`^\\s*${name}\\s*=\\s*\\S`, "m").test(current);

if (has("VAPID_PUBLIC_KEY") !== has("VAPID_PRIVATE_KEY")) {
  console.error(`Only one of the two VAPID keys is in ${file}. Remove it and run this again.`);
  process.exit(1);
}

const lines: string[] = [];
if (!has("VAPID_PUBLIC_KEY")) {
  const keys = generateVAPIDKeys();
  lines.push(`VAPID_PUBLIC_KEY=${keys.publicKey}`, `VAPID_PRIVATE_KEY=${keys.privateKey}`);
}
if (!has("CRON_SECRET")) lines.push(`CRON_SECRET=${randomBytes(32).toString("base64url")}`);

if (lines.length === 0) {
  console.log(`The keys are already in ${file}. Nothing changed.`);
} else {
  appendFileSync(file, `${current === "" || current.endsWith("\n") ? "" : "\n"}${lines.join("\n")}\n`);
  console.log(`Added to ${file}: ${lines.map((l) => l.split("=")[0]).join(", ")}`);
}
