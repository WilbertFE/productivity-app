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

interface DemoState {
  db: Db;
  applied: Set<string>;
  /** Serialises migration syncs so two requests never apply the same file twice. */
  lock: Promise<void>;
}

const globalForDemo = globalThis as unknown as { __demoState?: Promise<DemoState> };

interface SeedContext {
  tz: string;
  today: string;
  at: (day: string, time: string) => string;
}

/** Sample data for later migrations, keyed by file name. Generic, never personal. */
const SEEDERS: Record<string, (db: Db, ctx: SeedContext) => Promise<void>> = {};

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

function seedContext(): SeedContext {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return { tz, today: todayFor(tz), at: (day, time) => zonedTimeToUtc(day, time, tz).toISOString() };
}

async function seedBase(db: Db, { tz, today, at }: SeedContext) {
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

// Check-ins: the last week, with one missed day (forgiven), and today left open to try the button.
SEEDERS["0003_check_ins.sql"] = async (db, { today, at }) => {
  const past: [number, number | null, number | null, string | null][] = [
    [1, 4, 3, "Good focus in the morning"],
    [2, 3, 3, null],
    // 3 days ago: no check-in (a forgiven miss)
    [4, 2, 2, "Slow start, got going after lunch"],
    [5, 4, 4, null],
    [6, 5, 4, "Finished the problem set early"],
    [7, 3, 2, null],
  ];
  // A week of planned tasks too, so the progress charts have history (not tied to check-ins).
  const taskHistory: [number, number, number][] = [
    [1, 4, 4],
    [2, 3, 2],
    [4, 5, 3],
    [5, 4, 4],
    [6, 5, 5],
    [7, 3, 1],
  ];
  for (const [back, planned, done] of taskHistory) {
    const day = addDays(today, -back);
    for (let i = 0; i < planned; i++) {
      await db.query(
        `insert into tasks (user_id, title, day, is_priority, done_at, sort_order) values ($1, $2, $3, $4, $5, $6)`,
        [DEMO_USER_ID, `Sample task ${i + 1}`, day, i === 0, i < done ? at(day, "17:00") : null, i],
      );
    }
  }
  for (const [back, mood, energy, note] of past) {
    const day = addDays(today, -back);
    await db.query(`insert into check_ins (user_id, day, mood, energy, note) values ($1, $2, $3, $4, $5)`, [
      DEMO_USER_ID,
      day,
      mood,
      energy,
      note,
    ]);
    await db.query(
      `insert into xp_events (user_id, kind, ref, amount, day) values ($1, 'checkin', $2::text, 5, $2::date)
       on conflict do nothing`,
      [DEMO_USER_ID, day],
    );
  }
};

const MIGRATIONS_DIR = () => path.join(process.cwd(), "supabase", "migrations");
const migrationFiles = () => readdirSync(MIGRATIONS_DIR()).filter((f) => f.endsWith(".sql")).sort();

/** Applies migrations that have not run yet, each followed by its sample data. */
async function applyNew(state: DemoState) {
  const files = migrationFiles();
  if (files.every((f) => state.applied.has(f))) return;
  const ctx = seedContext();
  for (const file of files) {
    if (state.applied.has(file)) continue;
    await state.db.exec(readFileSync(path.join(MIGRATIONS_DIR(), file), "utf8"));
    state.applied.add(file);
    if (file === "0002_app.sql") await seedBase(state.db, ctx);
    else await SEEDERS[file]?.(state.db, ctx);
  }
}

async function createDemoState(): Promise<DemoState> {
  const { PGlite } = await import("@electric-sql/pglite");
  // Same value shapes as the pg pool in pool.ts: DATE stays 'YYYY-MM-DD', numbers are numbers.
  const db = new PGlite({
    parsers: { 1082: (v: string) => v, 20: (v: string) => Number(v), 1700: (v: string) => Number(v) },
  }) as unknown as Db;
  // Supabase has these roles; the migrations revoke access from them.
  await db.exec("create role anon; create role authenticated;");
  const state: DemoState = { db, applied: new Set(), lock: Promise.resolve() };
  await applyNew(state);
  return state;
}

async function getDemoDb(): Promise<Db> {
  if (!isDemo()) throw new Error("Demo database requested outside demo mode.");
  // Cached on globalThis so dev hot reloads keep the same data.
  const pending = (globalForDemo.__demoState ??= createDemoState());
  let state: DemoState;
  try {
    state = await pending;
  } catch (err) {
    globalForDemo.__demoState = undefined; // a failed start is retried, not remembered
    throw err;
  }
  // A migration added while the server is running is applied on the next query.
  state.lock = state.lock.then(() => applyNew(state));
  await state.lock;
  return state.db;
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
