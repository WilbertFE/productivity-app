import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Pool } from "pg";
import { DEMO_USER_EMAIL, DEMO_USER_ID, isDemo } from "./demo";
import { addDays, todayFor, zonedTimeToUtc } from "./dates";
import { habitInputSchema } from "./habits/types";

// In-memory Postgres (PGlite) for demo mode. It runs the real migrations in
// supabase/migrations, then adds a dummy account with sample data. Nothing is
// written to disk, so every dev-server start begins from the same sample day.
// Only imported through db.ts, and only ever used when isDemo() is true.

type Db = {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec(text: string): Promise<unknown>;
};

const globalForDemo = globalThis as unknown as { __demoDb?: Promise<Db> };

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

function readHabits() {
  // Your own habits when habits.local.json exists (git-ignored), else the placeholders.
  const file = existsSync("habits.local.json") ? "habits.local.json" : "habits.example.json";
  const parsed = JSON.parse(readFileSync(file, "utf8")) as { habits: unknown[] };
  return parsed.habits.map((h) => habitInputSchema.parse(h));
}

async function seed(db: Db) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = todayFor(tz);
  const at = (day: string, time: string) => zonedTimeToUtc(day, time, tz).toISOString();

  await db.query(`insert into "user" (id, name, email, "emailVerified") values ($1, 'Demo', $2, true)`, [
    DEMO_USER_ID,
    DEMO_USER_EMAIL,
  ]);
  await db.query(`insert into user_settings (user_id, timezone) values ($1, $2)`, [DEMO_USER_ID, tz]);

  // Habits
  const habitIds = new Map<string, { id: string; type: string; key: string }>();
  for (const [i, h] of readHabits().entries()) {
    const key = h.key ?? slug(h.name);
    const rows = (await db.query(
      `insert into habits (user_id, key, name, type, target, minimum, is_core, sort_order)
       values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8) returning id`,
      [
        DEMO_USER_ID,
        key,
        h.name,
        h.type,
        JSON.stringify(h.target),
        h.minimum ? JSON.stringify(h.minimum) : null,
        h.isCore,
        h.sortOrder ?? i,
      ],
    )).rows as { id: string }[];
    habitIds.set(key, { id: rows[0].id, type: h.type, key });
  }

  // Tasks: 3 priorities + 2 more planned today (with time boxes), and a few in the dump.
  const planned: [string, boolean, string, string, boolean][] = [
    ["Finish the algorithms problem set", true, "09:00", "10:30", false],
    ["Read the operating systems chapter", true, "10:45", "12:15", false],
    ["Draft the project proposal", true, "14:00", "15:30", false],
    ["Tidy desk and do laundry", false, "16:00", "16:45", false],
    ["Reply to emails", false, "08:00", "08:20", true],
  ];
  for (const [i, [title, priority, from, to, done]] of planned.entries()) {
    await db.query(
      `insert into tasks (user_id, title, day, is_priority, start_at, end_at, done_at, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [DEMO_USER_ID, title, today, priority, at(today, from), at(today, to), done ? at(today, to) : null, i],
    );
  }
  for (const [i, title] of ["Renew library card", "Book a dentist appointment", "Plan next week's gym days", "Script the next video"].entries()) {
    await db.query(`insert into tasks (user_id, title, sort_order) values ($1, $2, $3)`, [DEMO_USER_ID, title, i]);
  }
  await db.query(`insert into day_plans (user_id, day, planned_at, confirmed_at) values ($1, $2, $3, $3)`, [
    DEMO_USER_ID,
    today,
    at(addDays(today, -1), "21:00"),
  ]);

  // Habit history: the last 4 days full, today partly done, so streaks and bars have something to show.
  for (const h of habitIds.values()) {
    const full: Record<string, unknown> = { check: 1, quantity: 2000, duration: 60, limit: 30 };
    const value = full[h.type];
    if (value === undefined) continue;
    for (let back = 0; back <= 4; back++) {
      if (back === 0 && h.type !== "check" && h.key !== "study") continue;
      const day = addDays(today, -back);
      const todayValue = back === 0 ? (h.type === "duration" ? 25 : value) : value;
      await db.query(`insert into habit_logs (user_id, habit_id, day, value) values ($1, $2, $3, $4)`, [
        DEMO_USER_ID,
        h.id,
        day,
        todayValue,
      ]);
      await db.query(
        `insert into xp_events (user_id, kind, ref, amount, day) values ($1, 'habit', $2, 15, $3)
         on conflict do nothing`,
        [DEMO_USER_ID, `${h.id}:${day}`, day],
      );
    }
  }
}

async function createDemoDb(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  // Same value shapes as the pg pool in pool.ts: DATE stays 'YYYY-MM-DD', numbers are numbers.
  const db = new PGlite({
    parsers: { 1082: (v: string) => v, 20: (v: string) => Number(v), 1700: (v: string) => Number(v) },
  }) as unknown as Db;
  // Supabase has these roles; the migrations revoke access from them.
  await db.exec("create role anon; create role authenticated;");

  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(dir, file), "utf8"));
  }
  await seed(db);
  return db;
}

function getDemoDb(): Promise<Db> {
  if (!isDemo()) throw new Error("Demo database requested outside demo mode.");
  // Cached on globalThis so dev hot reloads keep the same data.
  globalForDemo.__demoDb ??= createDemoDb();
  return globalForDemo.__demoDb;
}

// One connection, so transactions from different requests must not interleave:
// connect() hands out the connection to one caller at a time. Plain pool
// queries are not queued behind a transaction (code inside one may call them).
let connectTail: Promise<void> = Promise.resolve();

export function createDemoPool(): Pool {
  const pool = {
    async query(text: string, params?: unknown[]) {
      return (await getDemoDb()).query(text, params);
    },
    async connect() {
      const previous = connectTail;
      let release!: () => void;
      connectTail = new Promise<void>((resolve) => (release = resolve));
      await previous;
      const db = await getDemoDb();
      return { query: (text: string, params?: unknown[]) => db.query(text, params), release };
    },
  };
  return pool as unknown as Pool;
}
