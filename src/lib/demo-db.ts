import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Pool } from "pg";
import { DEMO_USER_EMAIL, DEMO_USER_ID, isDemo } from "./demo";
import { addDays, todayFor, zonedTimeToUtc } from "./dates";
import { habitInputSchema } from "./habits/types";
import { billDueDate, cycleFor, previousCycle } from "./money/cycle";
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from "./money/types";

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

const globalForDemo = globalThis as unknown as { __demoStateV2?: Promise<DemoState> };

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

// Goals: two generic monthly goals (one close to its deadline, so it lands in "Do now"),
// weekly steps, a little progress, and one Today task linked to a step. Nothing here is real data.
SEEDERS["0005_goals.sql"] = async (db, { today }) => {
  const insert = async (text: string, params: unknown[]) => (await db.query(text, params)).rows as { id: string }[];
  const goal = async (
    level: string, parent: string | null, title: string, unit: string, target: number, start: number,
    deadline: string, why: string | null, hours: number | null, important: boolean, order: number,
  ) =>
    (await insert(
      `insert into goals (user_id, level, parent_id, title, metric_unit, target_value, start_value, deadline, why,
                          effort_hours_per_week, important, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id`,
      [DEMO_USER_ID, level, parent, title, unit, target, start, deadline, why, hours, important, order],
    ))[0].id;

  const reading = await goal("monthly", null, "Read 6 chapters of the algorithms textbook", "chapters", 6, 0, addDays(today, 3), "To feel ready for the next semester", 5, true, 0);
  const project = await goal("monthly", null, "Ship the first version of the side project", "features", 8, 0, addDays(today, 24), "A project to show in my portfolio", 8, true, 1);
  await goal("weekly", reading, "Read chapters 5 and 6", "chapters", 2, 0, addDays(today, 3), null, 3, true, 2);
  const stepB = await goal("weekly", project, "Finish the sign-in and settings screens", "features", 2, 0, addDays(today, 6), null, 4, true, 3);
  await goal("weekly", project, "Write the project README", "sections", 4, 0, addDays(today, 5), null, 1, false, 4);

  const progress: [string, number, number, string | null][] = [
    [reading, 5, 2, "Chapters 1 and 2"],
    [reading, 3, 1, null],
    [reading, 1, 1, "Chapter 4"],
    [project, 4, 3, "Auth, profile, settings"],
    [stepB, 1, 1, null],
  ];
  for (const [id, back, amount, note] of progress) {
    await db.query("insert into goal_progress (goal_id, user_id, day, amount, note) values ($1, $2, $3, $4, $5)", [
      id, DEMO_USER_ID, addDays(today, -back), amount, note,
    ]);
    await db.query(
      `insert into xp_events (user_id, kind, ref, amount, day) values ($1, 'goalProgress', $2, 5, $3) on conflict do nothing`,
      [DEMO_USER_ID, `${id}:${addDays(today, -back)}`, addDays(today, -back)],
    );
  }
  await db.query("update tasks set weekly_goal_id = $2 where user_id = $1 and title = $3", [
    DEMO_USER_ID, stepB, "Draft the project proposal",
  ]);
};

// Money: made-up student finances (allowance on the 5th, rent, a laptop goal, two small debts)
// so every Money page has something to show. Nothing here is real data.
SEEDERS["0004_money.sql"] = async (db, { today }) => {
  const insert = async (text: string, params: unknown[]) => (await db.query(text, params)).rows as { id: string }[];
  const START_DAY = 5;
  await db.query("insert into money_settings (user_id, cycle_start_day, monthly_income) values ($1, $2, $3)", [
    DEMO_USER_ID,
    START_DAY,
    2_500_000,
  ]);

  const wallet = async (name: string, kind: string, opening: number, order: number) =>
    (await insert(
      "insert into money_wallets (user_id, name, kind, opening_balance, sort_order) values ($1, $2, $3, $4, $5) returning id",
      [DEMO_USER_ID, name, kind, opening, order],
    ))[0].id;
  const cash = await wallet("Cash", "cash", 300_000, 0);
  const bank = await wallet("Bank", "bank", 800_000, 1);
  const ewallet = await wallet("E-wallet", "ewallet", 300_000, 2);

  const cat = new Map<string, string>();
  for (const [kind, list] of [
    ["expense", DEFAULT_EXPENSE_CATEGORIES],
    ["income", DEFAULT_INCOME_CATEGORIES],
  ] as const) {
    for (const [i, c] of list.entries()) {
      const id = (await insert(
        "insert into money_categories (user_id, name, kind, icon, sort_order) values ($1, $2, $3, $4, $5) returning id",
        [DEMO_USER_ID, c.name, kind, c.icon, i],
      ))[0].id;
      cat.set(`${kind}:${c.name}`, id);
    }
  }
  const exp = (name: string) => cat.get(`expense:${name}`)!;

  const bill = async (name: string, amount: number, dueDay: number, category: string) =>
    (await insert(
      "insert into money_bills (user_id, name, amount, due_day, category_id, wallet_id) values ($1, $2, $3, $4, $5, $6) returning id",
      [DEMO_USER_ID, name, amount, dueDay, exp(category), bank],
    ))[0].id;
  const rent = await bill("Boarding house rent", 900_000, 8, "Rent");
  const internet = await bill("Internet", 100_000, 25, "Internet and phone");
  await bill("Phone data", 75_000, 28, "Internet and phone");

  const goal = (await insert(
    "insert into money_goals (user_id, name, target_amount, deadline) values ($1, $2, $3, $4) returning id",
    [DEMO_USER_ID, "New laptop", 6_000_000, addDays(today, 200)],
  ))[0].id;

  const tx = (
    kind: string,
    walletId: string,
    amount: number,
    day: string,
    extra: { category?: string; to?: string; bill?: string; goal?: string; note?: string } = {},
  ) =>
    db.query(
      `insert into money_transactions (user_id, wallet_id, to_wallet_id, category_id, kind, amount, day, note, bill_id, goal_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [DEMO_USER_ID, walletId, extra.to ?? null, extra.category ?? null, kind, amount, day, extra.note ?? null, extra.bill ?? null, extra.goal ?? null],
    );

  // Two cycles of history: this one and the one before it.
  const current = cycleFor(today, START_DAY);
  const before = previousCycle(current, START_DAY);
  for (const c of [before, current]) {
    await tx("income", bank, 2_500_000, c.start, { category: cat.get("income:Allowance"), note: "Monthly allowance" });
    await tx("transfer", bank, 300_000, addDays(c.start, 1), { to: ewallet });
    await tx("transfer", bank, 200_000, addDays(c.start, 1), { to: cash });
    const rentDay = billDueDate(c, 8);
    if (rentDay <= today) await tx("expense", bank, 900_000, rentDay, { category: exp("Rent"), bill: rent, note: "Boarding house rent" });
  }
  // Last cycle's internet was paid; this cycle's is still coming up.
  await tx("expense", bank, 100_000, billDueDate(before, 25), { category: exp("Internet and phone"), bill: internet, note: "Internet" });

  await tx("saving", bank, 300_000, addDays(before.start, 6), { goal });
  await tx("saving", bank, 300_000, addDays(current.start, 2), { goal });
  await tx("saving", bank, 200_000, addDays(current.start, 10), { goal });
  await tx("income", cash, 250_000, addDays(current.start, 7), { category: cat.get("income:Part-time"), note: "Tutoring" });

  const food = [22_000, 18_000, 35_000, 15_000, 28_000, 20_000, 32_000];
  for (let back = 0; back < 48; back++) {
    const day = addDays(today, -back);
    if (day < before.start) break;
    if (back % 9 !== 4) await tx("expense", back % 3 === 0 ? ewallet : bank, food[back % 7], day, { category: exp("Food"), note: back % 3 === 0 ? "Lunch" : "Groceries" });
    if (back % 2 === 0) await tx("expense", cash, 12_000, day, { category: exp("Transport"), note: "Angkot" });
    if (back % 11 === 6) await tx("expense", ewallet, 65_000, day, { category: exp("Fun"), note: "Movie night" });
    if (back === 15) await tx("expense", bank, 140_000, day, { category: exp("Study"), note: "Course book" });
    if (back % 14 === 3) await tx("expense", cash, 25_000, day, { category: exp("Laundry") });
  }

  for (const [name, limit] of [["Food", 900_000], ["Transport", 250_000], ["Fun", 150_000], ["Study", 300_000]] as const) {
    await db.query("insert into money_budgets (user_id, category_id, monthly_limit) values ($1, $2, $3)", [DEMO_USER_ID, exp(name), limit]);
  }

  const debt = async (person: string, direction: string, amount: number, due: string | null) =>
    (await insert(
      "insert into money_debts (user_id, person, direction, amount, note, due_date) values ($1, $2, $3, $4, $5, $6) returning id",
      [DEMO_USER_ID, person, direction, amount, direction === "i_owe" ? "Group project supplies" : "Lunch and printing", due],
    ))[0].id;
  const iOwe = await debt("Rina", "i_owe", 150_000, addDays(today, 7));
  await debt("Dimas", "owed_to_me", 75_000, null);
  await db.query("insert into money_debt_payments (user_id, debt_id, amount, day) values ($1, $2, $3, $4)", [
    DEMO_USER_ID,
    iOwe,
    50_000,
    addDays(today, -3),
  ]);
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
  const pending = (globalForDemo.__demoStateV2 ??= createDemoState());
  let state: DemoState;
  try {
    state = await pending;
  } catch (err) {
    globalForDemo.__demoStateV2 = undefined; // a failed start is retried, not remembered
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
