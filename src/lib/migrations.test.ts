import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

// Applies every migration to a throwaway in-memory Postgres and checks the
// security rule: row level security on every table, and no public access.

async function migrate() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated;");
  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(dir, file), "utf8"));
  }
  return db;
}

test("every migration applies cleanly, in order", async () => {
  const db = await migrate();
  const { rows } = await db.query<{ n: number }>("select count(*)::int as n from pg_tables where schemaname = 'public'");
  assert.ok(rows[0].n > 0);
  await db.close();
});

test("row level security is on for every table", async () => {
  const db = await migrate();
  const { rows } = await db.query<{ relname: string }>(
    `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
  );
  assert.deepEqual(rows.map((r) => r.relname), [], "tables without RLS");
  await db.close();
});

test("there are no RLS policies (all access goes through the server)", async () => {
  const db = await migrate();
  const { rows } = await db.query<{ tablename: string }>("select tablename from pg_policies where schemaname = 'public'");
  assert.deepEqual(rows, []);
  await db.close();
});

test("anon and authenticated hold no privileges on any table", async () => {
  const db = await migrate();
  const { rows } = await db.query<{ grantee: string; table_name: string }>(
    `select grantee, table_name from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon', 'authenticated')`,
  );
  assert.deepEqual(rows, []);
  await db.close();
});
