import "server-only";
import { query, run, type Queryable } from "../db";
import type { Habit, HabitInput, HabitType } from "../habits/types";

interface Row {
  id: string;
  key: string | null;
  name: string;
  type: HabitType;
  target: Record<string, unknown>;
  minimum: Record<string, unknown> | null;
  is_core: boolean;
  sort_order: number;
  archived: boolean;
}

const COLUMNS = "id, key, name, type, target, minimum, is_core, sort_order, archived";

export const toHabit = (r: Row): Habit => ({
  id: r.id,
  key: r.key,
  name: r.name,
  type: r.type,
  target: r.target,
  minimum: r.minimum,
  isCore: r.is_core,
  sortOrder: r.sort_order,
  archived: r.archived,
});

export async function listHabits(userId: string, opts: { includeArchived?: boolean } = {}): Promise<Habit[]> {
  const rows = await query<Row>(
    `select ${COLUMNS} from habits
      where user_id = $1 ${opts.includeArchived ? "" : "and not archived"}
      order by sort_order, created_at`,
    [userId],
  );
  return rows.map(toHabit);
}

export async function getHabit(userId: string, id: string): Promise<Habit | null> {
  const rows = await query<Row>(`select ${COLUMNS} from habits where user_id = $1 and id = $2`, [userId, id]);
  return rows[0] ? toHabit(rows[0]) : null;
}

/** The habit playing a special role (key 'study' or 'plan_day'), if there is one. */
export async function getHabitByKey(userId: string, key: string, db?: Queryable): Promise<Habit | null> {
  const sql = `select ${COLUMNS} from habits where user_id = $1 and key = $2 and not archived`;
  const rows = db ? await run<Row>(db, sql, [userId, key]) : await query<Row>(sql, [userId, key]);
  return rows[0] ? toHabit(rows[0]) : null;
}

export async function createHabit(userId: string, input: HabitInput): Promise<Habit> {
  const rows = await query<Row>(
    `insert into habits (user_id, key, name, type, target, minimum, is_core, sort_order)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7,
             coalesce($8, (select coalesce(max(sort_order), -1) + 1 from habits where user_id = $1)))
     returning ${COLUMNS}`,
    [
      userId,
      input.key ?? null,
      input.name,
      input.type,
      JSON.stringify(input.target),
      input.minimum ? JSON.stringify(input.minimum) : null,
      input.isCore,
      input.sortOrder ?? null,
    ],
  );
  return toHabit(rows[0]);
}

export interface HabitChanges {
  name?: string;
  key?: string | null;
  isCore?: boolean;
  sortOrder?: number;
  archived?: boolean;
  target?: Record<string, unknown>;
  /** undefined = leave alone, null = clear */
  minimum?: Record<string, unknown> | null;
}

export async function updateHabit(userId: string, id: string, c: HabitChanges): Promise<Habit | null> {
  const rows = await query<Row>(
    `update habits set
        name = coalesce($3, name),
        key = case when $4::boolean then $5 else key end,
        is_core = coalesce($6, is_core),
        sort_order = coalesce($7, sort_order),
        archived = coalesce($8, archived),
        target = coalesce($9::jsonb, target),
        minimum = case when $10::boolean then $11::jsonb else minimum end,
        updated_at = now()
      where user_id = $1 and id = $2
      returning ${COLUMNS}`,
    [
      userId,
      id,
      c.name ?? null,
      c.key !== undefined,
      c.key ?? null,
      c.isCore ?? null,
      c.sortOrder ?? null,
      c.archived ?? null,
      c.target ? JSON.stringify(c.target) : null,
      c.minimum !== undefined,
      c.minimum ? JSON.stringify(c.minimum) : null,
    ],
  );
  return rows[0] ? toHabit(rows[0]) : null;
}
