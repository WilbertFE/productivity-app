import "server-only";
import { getPool, query, run, lockUser, withTransaction, type Queryable } from "../db";
import { timeOfDay, zonedTimeToUtc } from "../dates";
import { RuleError } from "../errors";
import { MAX_PLANNED, MAX_PRIORITIES, type RemindMinutes, type Task, type TaskResult } from "../tasks/types";
import type { TaskCreate, TaskPatch } from "../validation/tasks";
import { awardXp } from "./xp";

interface Row {
  id: string;
  title: string;
  day: string | null;
  is_priority: boolean;
  start_at: Date | null;
  end_at: Date | null;
  done_at: Date | null;
  sort_order: number;
  weekly_goal_id: string | null;
  remind_minutes: RemindMinutes | null;
}

const COLS = "id, title, day, is_priority, start_at, end_at, done_at, sort_order, weekly_goal_id, remind_minutes";

const toTask = (r: Row, tz: string, goalTitles: Map<string, string> = new Map()): Task => ({
  id: r.id,
  title: r.title,
  day: r.day,
  isPriority: r.is_priority,
  start: r.start_at ? timeOfDay(r.start_at, tz) : null,
  end: r.end_at ? timeOfDay(r.end_at, tz) : null,
  done: r.done_at !== null,
  remindMinutes: r.remind_minutes,
  sortOrder: r.sort_order,
  weeklyGoalId: r.weekly_goal_id,
  goalTitle: r.weekly_goal_id ? (goalTitles.get(r.weekly_goal_id) ?? null) : null,
});

/** Titles of the goals tasks are linked to, in one query. */
async function goalTitlesFor(db: Queryable, rows: Row[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((r) => r.weekly_goal_id).filter((id): id is string => id !== null))];
  if (ids.length === 0) return new Map();
  const found = await run<{ id: string; title: string }>(db, "select id, title from goals where id = any($1::uuid[])", [ids]);
  return new Map(found.map((g) => [g.id, g.title]));
}

/** A task can only be linked to one of your own active weekly goals. */
async function checkWeeklyGoal(db: Queryable, userId: string, goalId: string) {
  const [g] = await run<{ id: string }>(
    db,
    "select id from goals where user_id = $1 and id = $2 and level = 'weekly' and status = 'active'",
    [userId, goalId],
  );
  if (!g) throw new RuleError("Pick one of your active weekly goals", 400);
}

/** Tasks planned for one day: priorities first, then by time box, then by order added. */
export async function listPlanned(userId: string, day: string, tz: string): Promise<Task[]> {
  const rows = await query<Row>(
    `select ${COLS} from tasks where user_id = $1 and day = $2
      order by is_priority desc, start_at nulls last, sort_order, created_at`,
    [userId, day],
  );
  const titles = await goalTitlesFor(getPool(), rows);
  return rows.map((r) => toTask(r, tz, titles));
}

/**
 * Everything not planned yet: the dump, plus unfinished tasks from earlier
 * days. Slipped tasks just wait here; nothing is marked as failed.
 */
export async function listBacklog(userId: string, today: string, tz: string): Promise<Task[]> {
  const rows = await query<Row>(
    `select ${COLS} from tasks
      where user_id = $1 and done_at is null and (day is null or day < $2)
      order by day nulls first, sort_order, created_at`,
    [userId, today],
  );
  const titles = await goalTitlesFor(getPool(), rows);
  return rows.map((r) => toTask(r, tz, titles));
}

async function countPlanned(db: Queryable, userId: string, day: string, exceptId: string | null) {
  const [row] = await run<{ n: number }>(
    db,
    `select count(*)::int as n from tasks
      where user_id = $1 and day = $2 and ($3::uuid is null or id <> $3::uuid)`,
    [userId, day, exceptId],
  );
  return row.n;
}

async function countPriorities(db: Queryable, userId: string, day: string, exceptId: string | null) {
  const [row] = await run<{ n: number }>(
    db,
    `select count(*)::int as n from tasks
      where user_id = $1 and day = $2 and is_priority and ($3::uuid is null or id <> $3::uuid)`,
    [userId, day, exceptId],
  );
  return row.n;
}

export async function createTask(userId: string, input: TaskCreate, tz: string): Promise<Task> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const day = input.day ?? null;
    if (day && (await countPlanned(client, userId, day, null)) >= MAX_PLANNED) {
      throw new RuleError(`That day already has ${MAX_PLANNED} tasks`);
    }
    const goalId = input.weeklyGoalId ?? null;
    if (goalId) await checkWeeklyGoal(client, userId, goalId);
    const [row] = await run<Row>(
      client,
      `insert into tasks (user_id, title, day, weekly_goal_id, sort_order)
       values ($1, $2, $3, $4, (select coalesce(max(sort_order), -1) + 1 from tasks where user_id = $1))
       returning ${COLS}`,
      [userId, input.title, day, goalId],
    );
    return toTask(row, tz, await goalTitlesFor(client, [row]));
  });
}

export async function updateTask(
  userId: string,
  id: string,
  patch: TaskPatch,
  tz: string,
  today: string,
): Promise<TaskResult> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const [cur] = await run<Row>(client, `select ${COLS} from tasks where user_id = $1 and id = $2 for update`, [userId, id]);
    if (!cur) throw new RuleError("Task not found", 404);

    const day = patch.day !== undefined ? patch.day : cur.day;
    const movedDay = day !== cur.day;
    let isPriority = patch.isPriority ?? (movedDay ? false : cur.is_priority);
    let start = cur.start_at ? timeOfDay(cur.start_at, tz) : null;
    let end = cur.end_at ? timeOfDay(cur.end_at, tz) : null;

    if (patch.start !== undefined || patch.end !== undefined) {
      if (patch.start === undefined || patch.end === undefined || (patch.start === null) !== (patch.end === null)) {
        throw new RuleError("Set both a start and an end time (or clear both)", 400);
      }
      start = patch.start;
      end = patch.end;
    } else if (movedDay) {
      // A time box belongs to its day.
      start = null;
      end = null;
    }

    if (day === null) {
      if (patch.isPriority === true) throw new RuleError("Plan the task for a day before making it a priority", 400);
      if (patch.start || patch.end) throw new RuleError("Plan the task for a day before time boxing it", 400);
      isPriority = false;
      start = null;
      end = null;
    } else {
      if (movedDay && (await countPlanned(client, userId, day, id)) >= MAX_PLANNED) {
        throw new RuleError(`That day already has ${MAX_PLANNED} tasks`);
      }
      if (isPriority && (!cur.is_priority || movedDay) && (await countPriorities(client, userId, day, id)) >= MAX_PRIORITIES) {
        throw new RuleError(`Only ${MAX_PRIORITIES} priorities a day`);
      }
    }

    let startAt: Date | null = null;
    let endAt: Date | null = null;
    if (day !== null && start && end) {
      startAt = zonedTimeToUtc(day, start, tz);
      endAt = zonedTimeToUtc(day, end, tz);
      if (endAt <= startAt) throw new RuleError("The end must be after the start", 400);
      const [clash] = await run<{ title: string }>(
        client,
        `select title from tasks
          where user_id = $1 and id <> $2 and day = $3 and start_at < $5 and end_at > $4 limit 1`,
        [userId, id, day, startAt, endAt],
      );
      if (clash) throw new RuleError(`That time overlaps with "${clash.title}"`);
    }

    const goalId = patch.weeklyGoalId !== undefined ? patch.weeklyGoalId : cur.weekly_goal_id;
    if (patch.weeklyGoalId) await checkWeeklyGoal(client, userId, patch.weeklyGoalId);

    const remind = patch.remindMinutes !== undefined ? patch.remindMinutes : cur.remind_minutes;

    const newlyDone = patch.done === true && cur.done_at === null;
    const [row] = await run<Row>(
      client,
      `update tasks set
          title = $3, day = $4, is_priority = $5, start_at = $6, end_at = $7,
          done_at = case when $8::boolean is null then done_at
                         when $8::boolean then coalesce(done_at, now())
                         else null end,
          weekly_goal_id = $9,
          remind_minutes = $10,
          -- a moved time box or a new notice period is reminded again
          reminded_at = case when start_at is distinct from $6 or remind_minutes is distinct from $10 then null else reminded_at end,
          updated_at = now()
        where user_id = $1 and id = $2
        returning ${COLS}`,
      [userId, id, patch.title ?? cur.title, day, isPriority, startAt, endAt, patch.done ?? null, goalId, remind],
    );

    let xp = 0;
    if (newlyDone) xp = await awardXp(client, userId, isPriority ? "priority" : "task", id, day ?? today);
    return { task: toTask(row, tz, await goalTitlesFor(client, [row])), xp };
  });
}

export async function deleteTask(userId: string, id: string): Promise<boolean> {
  const rows = await query<{ id: string }>("delete from tasks where user_id = $1 and id = $2 returning id", [userId, id]);
  return rows.length > 0;
}
