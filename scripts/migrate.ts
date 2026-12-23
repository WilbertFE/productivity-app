// Applies supabase/migrations/*.sql in order, each inside a transaction.
// Usage: npm run db:migrate   (needs MIGRATION_DATABASE_URL in .env.local)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) {
    console.error("MIGRATION_DATABASE_URL is not set. Add it to .env.local (see .env.example).");
    process.exit(1);
  }

  const dir = join(process.cwd(), "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(
      "create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    // The bookkeeping table is private too: RLS on, no policies.
    await client.query("alter table _migrations enable row level security");
    await client.query(`do $$ begin
      if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on table _migrations from anon; end if;
      if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on table _migrations from authenticated; end if;
    end $$`);

    const { rows } = await client.query<{ name: string }>("select name from _migrations");
    const applied = new Set(rows.map((r) => r.name));

    let count = 0;
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = readFileSync(join(dir, file), "utf8");
      console.log(`Applying ${file} ...`);
      try {
        await client.query("begin");
        await client.query(sql);
        await client.query("insert into _migrations (name) values ($1)", [file]);
        await client.query("commit");
        count++;
      } catch (err) {
        await client.query("rollback");
        throw err;
      }
    }
    console.log(count === 0 ? "Database is up to date." : `Applied ${count} migration(s).`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
