// Loads habits from a git-ignored JSON file into the database.
// Usage: npm run habits:seed [-- path/to/file.json] [--update]
//   default file: habits.local.json (see habits.example.json for the shape)
//   existing habits (matched by key) are left alone unless --update is given,
//   so edits you made in the app are not overwritten.
import { readFileSync } from "node:fs";
import { z } from "zod";
import { habitInputSchema } from "../src/lib/habits/types";
import { createPool } from "../src/lib/pool";

const fileSchema = z.object({ habits: z.array(habitInputSchema).min(1) });

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

async function main() {
  const args = process.argv.slice(2);
  const update = args.includes("--update");
  const file = args.find((a) => !a.startsWith("--")) ?? "habits.local.json";

  const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) {
    console.error("Set MIGRATION_DATABASE_URL (or DATABASE_URL) in .env.local first.");
    process.exit(1);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.error(`Could not read ${file}. Copy habits.example.json to habits.local.json and edit it.`);
    process.exit(1);
  }
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) {
    console.error(`${file} is not valid:`);
    for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
    process.exit(1);
  }

  const pool = createPool(url, 1);
  try {
    const users = await pool.query<{ id: string }>('select id from "user" limit 1');
    if (users.rows.length === 0) {
      console.error("No account yet. Run `npm run user:create` first.");
      process.exit(1);
    }
    const userId = users.rows[0].id;

    let added = 0;
    let updated = 0;
    for (const [i, h] of parsed.data.habits.entries()) {
      const key = h.key ?? slug(h.name);
      const params = [
        userId,
        key,
        h.name,
        h.type,
        JSON.stringify(h.target),
        h.minimum ? JSON.stringify(h.minimum) : null,
        h.isCore,
        h.sortOrder ?? i,
      ];
      const insert = `insert into habits (user_id, key, name, type, target, minimum, is_core, sort_order)
        values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8)
        on conflict (user_id, key) where key is not null`;
      const sql = update
        ? `${insert} do update set name = excluded.name, type = excluded.type, target = excluded.target,
             minimum = excluded.minimum, is_core = excluded.is_core, sort_order = excluded.sort_order,
             archived = false, updated_at = now()
           returning (xmax = 0) as inserted`
        : `${insert} do nothing returning true as inserted`;
      const res = await pool.query<{ inserted: boolean }>(sql, params);
      if (res.rows.length === 0) continue;
      if (res.rows[0].inserted) added++;
      else updated++;
    }
    console.log(`Habits: ${added} added, ${updated} updated, ${parsed.data.habits.length - added - updated} left as they were.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
