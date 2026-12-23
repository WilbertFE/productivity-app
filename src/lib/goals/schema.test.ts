import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

// The goals tables enforce their own shape, whatever the app code does.

async function migrate() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated;");
  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(dir, file), "utf8"));
  }
  await db.query(`insert into "user" (id, name, email, "emailVerified") values ('u1', 'T', 't@example.com', true)`);
  return db;
}

const monthly = `insert into goals (user_id, level, title, metric_unit, target_value, deadline) values ('u1', 'monthly', 'Read the OS textbook', 'chapters', 10, '2026-03-31') returning id`;

test("a weekly goal needs a parent, and a monthly goal cannot have one", async () => {
  const db = await migrate();
  const { rows } = await db.query<{ id: string }>(monthly);
  const parent = rows[0].id;
  await assert.rejects(
    db.query(`insert into goals (user_id, level, title, metric_unit, target_value, deadline) values ('u1', 'weekly', 'Read two chapters', 'chapters', 2, '2026-03-14')`),
  );
  await assert.rejects(
    db.query(`insert into goals (user_id, level, parent_id, title, metric_unit, target_value, deadline) values ('u1', 'monthly', $1, 'Another monthly one', 'x', 1, '2026-03-31')`, [parent]),
  );
  await db.query(
    `insert into goals (user_id, level, parent_id, title, metric_unit, target_value, deadline) values ('u1', 'weekly', $1, 'Read two chapters', 'chapters', 2, '2026-03-14')`,
    [parent],
  );
  await db.close();
});

test("the target must differ from the start, and be above zero", async () => {
  const db = await migrate();
  await assert.rejects(db.query(`insert into goals (user_id, level, title, metric_unit, target_value, start_value, deadline) values ('u1', 'monthly', 'Read the OS textbook', 'chapters', 5, 5, '2026-03-31')`));
  await assert.rejects(db.query(`insert into goals (user_id, level, title, metric_unit, target_value, deadline) values ('u1', 'monthly', 'Read the OS textbook', 'chapters', 0, '2026-03-31')`));
  await db.close();
});

test("only an achieved goal has an achieved time", async () => {
  const db = await migrate();
  await assert.rejects(db.query(`update goals set achieved_at = now() where false; insert into goals (user_id, level, title, metric_unit, target_value, deadline, achieved_at) values ('u1', 'monthly', 'Read the OS textbook', 'chapters', 3, '2026-03-31', now())`));
  await db.close();
});

test("a goal with weekly steps cannot be deleted, and deleting a weekly goal unlinks its tasks", async () => {
  const db = await migrate();
  const parent = (await db.query<{ id: string }>(monthly)).rows[0].id;
  const weekly = (
    await db.query<{ id: string }>(
      `insert into goals (user_id, level, parent_id, title, metric_unit, target_value, deadline) values ('u1', 'weekly', $1, 'Read two chapters', 'chapters', 2, '2026-03-14') returning id`,
      [parent],
    )
  ).rows[0].id;
  await db.query(`insert into tasks (user_id, title, weekly_goal_id) values ('u1', 'Read chapter 1', $1)`, [weekly]);
  await assert.rejects(db.query(`delete from goals where id = $1`, [parent]));
  await db.query(`delete from goals where id = $1`, [weekly]);
  const { rows } = await db.query<{ weekly_goal_id: string | null }>(`select weekly_goal_id from tasks`);
  assert.equal(rows[0].weekly_goal_id, null);
  await db.query(`delete from goals where id = $1`, [parent]);
  await db.close();
});

test("progress entries are changes, never zero, and go away with the goal", async () => {
  const db = await migrate();
  const id = (await db.query<{ id: string }>(monthly)).rows[0].id;
  await assert.rejects(db.query(`insert into goal_progress (goal_id, user_id, day, amount) values ($1, 'u1', '2026-03-02', 0)`, [id]));
  await db.query(`insert into goal_progress (goal_id, user_id, day, amount) values ($1, 'u1', '2026-03-02', 2.5), ($1, 'u1', '2026-03-03', -0.5)`, [id]);
  const { rows } = await db.query<{ total: number }>(`select sum(amount)::float as total from goal_progress`);
  assert.equal(rows[0].total, 2);
  await db.query(`delete from goals where id = $1`, [id]);
  assert.equal((await db.query(`select 1 from goal_progress`)).rows.length, 0);
  await db.close();
});
