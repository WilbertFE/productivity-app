import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { dispatchReminders, type SendPush } from "./dispatch";

const NOW = new Date("2026-03-10T08:00:00Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString();

async function setup() {
  const db = new PGlite();
  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(dir, file), "utf8"));
  }
  await db.query(`insert into "user" ("id", "name", "email", "emailVerified") values ('u1', 'Test', 'test@example.com', true)`);
  await db.query("insert into user_settings (user_id, timezone) values ('u1', 'Asia/Jakarta')");
  await db.query("insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ('u1', 'https://push.example.com/a', 'k', 's')");
  return db;
}

async function addTask(db: PGlite, title: string, startsIn: number, remind: number | null = 30, done = false) {
  await db.query(
    `insert into tasks (user_id, title, day, start_at, end_at, remind_minutes, done_at)
     values ('u1', $1, '2026-03-10', $2, $3, $4, $5)`,
    [title, at(startsIn), at(startsIn + 30), remind, done ? at(0) : null],
  );
}

function recorder() {
  const titles: string[] = [];
  const bodies: string[] = [];
  const send: SendPush = async (_to, message) => {
    titles.push(message.title);
    bodies.push(message.body);
  };
  return { titles, bodies, send };
}

test("only tasks inside their window are sent, once", async () => {
  const db = await setup();
  await addTask(db, "in 30", 30);
  await addTask(db, "in 31", 31);
  await addTask(db, "in 45, one hour notice", 45, 60);
  await addTask(db, "reminder off", 10, null);
  await addTask(db, "already done", 10, 30, true);
  await addTask(db, "already started", -1);
  const { titles, bodies, send } = recorder();

  await dispatchReminders(db, send, NOW);
  assert.deepEqual(titles.sort(), ["in 30", "in 45, one hour notice"]);
  assert.ok(bodies.includes("Starts at 15:30")); // in the user's time zone

  await dispatchReminders(db, send, NOW);
  assert.equal(titles.length, 2);
  await db.close();
});

test("a passing failure is retried; a dead device is forgotten", async () => {
  const db = await setup();
  await addTask(db, "soon", 10);
  const failWith = (statusCode: number): SendPush => async () => {
    throw Object.assign(new Error("push"), { statusCode });
  };

  await dispatchReminders(db, failWith(500), NOW);
  const retried = recorder();
  await dispatchReminders(db, retried.send, NOW);
  assert.deepEqual(retried.titles, ["soon"]);

  await addTask(db, "later", 20);
  await dispatchReminders(db, failWith(410), NOW);
  const { rows } = await db.query<{ n: number }>("select count(*)::int as n from push_subscriptions");
  assert.equal(rows[0].n, 0);
  await db.close();
});
