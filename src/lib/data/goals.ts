import "server-only";
import { addDays, todayFor, type Day } from "../dates";
import { getPool, lockUser, query, run, withTransaction, type Queryable } from "../db";
import { RuleError } from "../errors";
import { isReached } from "../goals/progress";
import { checkSmart, type SmartContext, type SmartReport } from "../goals/smart";
import { MAX_ACTIVE_MONTHLY, type Goal, type GoalFields, type GoalStatus } from "../goals/types";
import { toView, type GoalView } from "../goals/view";
import type { GoalCheck, GoalCreate, GoalPatch, GoalProgressInput } from "../validation/goals";
import { awardXp } from "./xp";

interface Row {
  id: string;
  level: "monthly" | "weekly";
  parent_id: string | null;
  title: string;
  metric_unit: string;
  target_value: number;
  start_value: number;
  deadline: string;
  why: string | null;
  effort_hours_per_week: number | null;
  important: boolean;
  urgent_override: boolean | null;
  status: GoalStatus;
  achieved_at: Date | null;
  sort_order: number;
  created_at: Date;
  progress_sum: number;
}

const COLS = `g.id, g.level, g.parent_id, g.title, g.metric_unit, g.target_value, g.start_value, g.deadline,
  g.why, g.effort_hours_per_week, g.important, g.urgent_override, g.status, g.achieved_at, g.sort_order, g.created_at,
  coalesce((select sum(p.amount) from goal_progress p where p.goal_id = g.id), 0) as progress_sum`;

const round2 = (n: number) => Math.round(n * 100) / 100;

const toGoal = (r: Row, tz: string): Goal => ({
  id: r.id,
  level: r.level,
  parentId: r.parent_id,
  title: r.title,
  metricUnit: r.metric_unit,
  targetValue: Number(r.target_value),
  startValue: Number(r.start_value),
  deadline: r.deadline,
  why: r.why,
  effortHoursPerWeek: r.effort_hours_per_week === null ? null : Number(r.effort_hours_per_week),
  important: r.important,
  urgentOverride: r.urgent_override,
  status: r.status,
  createdDay: todayFor(tz, r.created_at),
  achievedAt: r.achieved_at ? r.achieved_at.toISOString() : null,
  sortOrder: r.sort_order,
  current: round2(Number(r.start_value) + Number(r.progress_sum)),
});

export type SmartOutcome<T> = { ok: true; value: T; report: SmartReport } | { ok: false; report: SmartReport };

async function loadRow(db: Queryable, userId: string, id: string, lock = false): Promise<Row | undefined> {
  const [row] = await run<Row>(
    db,
    `select ${COLS} from goals g where g.user_id = $1 and g.id = $2 ${lock ? "for update" : ""}`,
    [userId, id],
  );
  return row;
}

/** Every goal, newest first within each status. */
export async function listGoals(userId: string, tz: string): Promise<Goal[]> {
  const rows = await query<Row>(`select ${COLS} from goals g where g.user_id = $1 order by g.sort_order, g.created_at`, [userId]);
  return rows.map((r) => toGoal(r, tz));
}

export async function listGoalViews(userId: string, tz: string, today: Day): Promise<GoalView[]> {
  return (await listGoals(userId, tz)).map((g) => toView(g, today));
}

/** Active weekly goals, for linking a task to one. */
export async function listWeeklyGoalOptions(userId: string): Promise<{ id: string; title: string }[]> {
  return query<{ id: string; title: string }>(
    "select id, title from goals where user_id = $1 and level = 'weekly' and status = 'active' order by deadline, created_at",
    [userId],
  );
}

/** What the SMART check needs to know about your other goals. */
async function smartContext(
  db: Queryable,
  userId: string,
  fields: Pick<GoalFields, "level" | "parentId" | "metricUnit">,
  today: Day,
  opts: { excludeId: string | null; deadlineIsNew: boolean },
): Promise<SmartContext> {
  let parent: { deadline: Day } | null = null;
  if (fields.parentId) {
    const [p] = await run<{ deadline: string; level: string; status: string }>(
      db,
      "select deadline, level, status from goals where user_id = $1 and id = $2",
      [userId, fields.parentId],
    );
    if (!p) throw new RuleError("That monthly goal was not found", 404);
    if (p.level !== "monthly" || p.status !== "active") throw new RuleError("Pick one of your active monthly goals", 400);
    parent = { deadline: p.deadline };
  }

  const [monthly] = await run<{ n: number }>(
    db,
    `select count(*)::int as n from goals
      where user_id = $1 and level = 'monthly' and status = 'active' and ($2::uuid is null or id <> $2::uuid)`,
    [userId, opts.excludeId],
  );

  // Hours already promised: all active monthly goals, or the weekly goals that overlap this week.
  const [effort] = await run<{ hours: number }>(
    db,
    `select coalesce(sum(effort_hours_per_week), 0) as hours from goals
      where user_id = $1 and status = 'active' and level = $2 and ($3::uuid is null or id <> $3::uuid)
        and ($2 = 'monthly' or deadline <= $4)`,
    [userId, fields.level, opts.excludeId, addDays(today, 7)],
  );

  // Your usual weekly pace on finished goals counted in the same unit.
  const finished = await run<{ target_value: number; start_value: number; created_at: Date; achieved_at: Date }>(
    db,
    `select target_value, start_value, created_at, achieved_at from goals
      where user_id = $1 and status = 'achieved' and achieved_at is not null and lower(metric_unit) = lower($2)
      order by achieved_at desc limit 5`,
    [userId, fields.metricUnit.trim()],
  );
  const paces = finished
    .map((g) => {
      const weeks = Math.max(1, (g.achieved_at.getTime() - g.created_at.getTime()) / (7 * 86_400_000));
      return Math.abs(Number(g.target_value) - Number(g.start_value)) / weeks;
    })
    .sort((a, b) => a - b);
  const usualPacePerWeek = paces.length ? paces[Math.floor(paces.length / 2)] : null;

  return {
    today,
    parent,
    otherEffortHours: Number(effort.hours),
    activeMonthly: monthly.n,
    usualPacePerWeek,
    deadlineIsNew: opts.deadlineIsNew,
  };
}

const fromCreate = (input: GoalCreate): GoalFields => ({
  level: input.level,
  parentId: input.parentId ?? null,
  title: input.title.trim(),
  metricUnit: input.metricUnit.trim(),
  targetValue: input.targetValue,
  startValue: input.startValue,
  deadline: input.deadline,
  why: input.why?.trim() || null,
  effortHoursPerWeek: input.effortHoursPerWeek ?? null,
  important: input.important,
  urgentOverride: input.urgentOverride ?? null,
});

export async function createGoal(userId: string, input: GoalCreate, tz: string, today: Day): Promise<SmartOutcome<GoalView>> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const fields = fromCreate(input);
    const report = checkSmart(fields, await smartContext(client, userId, fields, today, { excludeId: null, deadlineIsNew: true }));
    if (!report.ok) return { ok: false as const, report };

    const [{ id }] = await run<{ id: string }>(
      client,
      `insert into goals (user_id, level, parent_id, title, metric_unit, target_value, start_value, deadline, why,
                          effort_hours_per_week, important, urgent_override, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
               (select coalesce(max(sort_order), -1) + 1 from goals where user_id = $1))
       returning id`,
      [
        userId, fields.level, fields.parentId, fields.title, fields.metricUnit, fields.targetValue, fields.startValue,
        fields.deadline, fields.why, fields.effortHoursPerWeek, fields.important, fields.urgentOverride,
      ],
    );
    const row = (await loadRow(client, userId, id))!;
    return { ok: true as const, value: toView(toGoal(row, tz), today), report };
  });
}

/** Dry run for the form: the same check as saving, without saving. */
export async function previewSmart(userId: string, input: GoalCheck, today: Day): Promise<SmartReport> {
  const db = getPool();
  const editing = input.goalId ? await loadRow(db, userId, input.goalId) : undefined;
  const fields: GoalFields = {
    level: editing?.level ?? input.level,
    parentId: editing ? editing.parent_id : (input.parentId ?? null),
    title: input.title,
    metricUnit: input.metricUnit,
    targetValue: input.targetValue ?? 0,
    startValue: input.startValue ?? 0,
    deadline: input.deadline,
    why: input.why ?? null,
    effortHoursPerWeek: input.effortHoursPerWeek ?? null,
    important: true,
    urgentOverride: null,
  };
  const ctx = await smartContext(db, userId, fields, today, {
    excludeId: editing?.id ?? null,
    deadlineIsNew: !editing || editing.deadline !== input.deadline,
  });
  return checkSmart(fields, ctx);
}

export interface GoalChange {
  goal: GoalView;
  xp: number;
}

export async function updateGoal(
  userId: string,
  id: string,
  patch: GoalPatch,
  tz: string,
  today: Day,
): Promise<SmartOutcome<GoalChange>> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const cur = await loadRow(client, userId, id, true);
    if (!cur) throw new RuleError("Goal not found", 404);
    const before = toGoal(cur, tz);

    const next: GoalFields = {
      level: before.level,
      parentId: before.parentId,
      title: patch.title?.trim() ?? before.title,
      metricUnit: patch.metricUnit?.trim() ?? before.metricUnit,
      targetValue: patch.targetValue ?? before.targetValue,
      startValue: patch.startValue ?? before.startValue,
      deadline: patch.deadline ?? before.deadline,
      why: patch.why === undefined ? before.why : patch.why?.trim() || null,
      effortHoursPerWeek: patch.effortHoursPerWeek === undefined ? before.effortHoursPerWeek : patch.effortHoursPerWeek,
      important: patch.important ?? before.important,
      urgentOverride: patch.urgentOverride === undefined ? before.urgentOverride : patch.urgentOverride,
    };
    const status = patch.status ?? before.status;
    const contentChanged =
      patch.title !== undefined || patch.metricUnit !== undefined || patch.targetValue !== undefined ||
      patch.startValue !== undefined || patch.deadline !== undefined || patch.why !== undefined ||
      patch.effortHoursPerWeek !== undefined;
    const reactivated = status === "active" && before.status !== "active";

    // Re-check what changed, but only for a goal that is (or becomes) active.
    let report = checkSmart(next, {
      today,
      parent: before.parentId ? { deadline: next.deadline } : null,
      otherEffortHours: 0,
      activeMonthly: 0,
      usualPacePerWeek: null,
      deadlineIsNew: false,
    });
    if (status === "active" && (contentChanged || reactivated)) {
      report = checkSmart(
        next,
        await smartContext(client, userId, next, today, {
          excludeId: id,
          deadlineIsNew: patch.deadline !== undefined && patch.deadline !== before.deadline,
        }),
      );
      if (!report.ok) return { ok: false as const, report };
    }
    if (reactivated && before.level === "monthly") {
      const [n] = await run<{ n: number }>(
        client,
        "select count(*)::int as n from goals where user_id = $1 and level = 'monthly' and status = 'active' and id <> $2",
        [userId, id],
      );
      if (n.n >= MAX_ACTIVE_MONTHLY) throw new RuleError(`You already have ${MAX_ACTIVE_MONTHLY} monthly goals`);
    }

    const becomesAchieved = status === "achieved" && before.status !== "achieved";
    await run(
      client,
      `update goals set title = $3, metric_unit = $4, target_value = $5, start_value = $6, deadline = $7, why = $8,
              effort_hours_per_week = $9, important = $10, urgent_override = $11, status = $12,
              achieved_at = case when $12 = 'achieved' then coalesce(achieved_at, now()) else null end
        where user_id = $1 and id = $2`,
      [
        userId, id, next.title, next.metricUnit, next.targetValue, next.startValue, next.deadline, next.why,
        next.effortHoursPerWeek, next.important, next.urgentOverride, status,
      ],
    );
    // Dropping a monthly goal drops the weekly steps that belong to it.
    if (status === "dropped" && before.status !== "dropped" && before.level === "monthly") {
      await run(client, "update goals set status = 'dropped' where user_id = $1 and parent_id = $2 and status = 'active'", [userId, id]);
    }

    let xp = 0;
    if (becomesAchieved) xp = await awardXp(client, userId, "goalAchieved", id, today);
    const row = (await loadRow(client, userId, id))!;
    return { ok: true as const, value: { goal: toView(toGoal(row, tz), today), xp }, report };
  });
}

export async function deleteGoal(userId: string, id: string): Promise<boolean> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const [children] = await run<{ n: number }>(client, "select count(*)::int as n from goals where user_id = $1 and parent_id = $2", [userId, id]);
    if (children.n > 0) throw new RuleError("Delete its weekly goals first");
    const rows = await run<{ id: string }>(client, "delete from goals where user_id = $1 and id = $2 returning id", [userId, id]);
    return rows.length > 0;
  });
}

/** Adds a change to the current value. Reaching the target marks the goal achieved. */
export async function addProgress(
  userId: string,
  goalId: string,
  input: GoalProgressInput,
  tz: string,
  today: Day,
): Promise<GoalChange> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const cur = await loadRow(client, userId, goalId, true);
    if (!cur) throw new RuleError("Goal not found", 404);
    if (cur.status !== "active") throw new RuleError("Only an active goal takes progress");
    const day = input.day ?? today;
    if (day > today) throw new RuleError("Progress cannot be in the future", 400);

    await run(client, "insert into goal_progress (goal_id, user_id, day, amount, note) values ($1, $2, $3, $4, $5)", [
      goalId, userId, day, input.amount, input.note?.trim() || null,
    ]);

    let xp = 0;
    if (input.amount > 0) xp += await awardXp(client, userId, "goalProgress", `${goalId}:${day}`, day);

    const updated = toGoal((await loadRow(client, userId, goalId))!, tz);
    if (isReached(updated)) {
      await run(client, "update goals set status = 'achieved', achieved_at = coalesce(achieved_at, now()) where user_id = $1 and id = $2", [
        userId, goalId,
      ]);
      xp += await awardXp(client, userId, "goalAchieved", goalId, today);
    }
    const row = (await loadRow(client, userId, goalId))!;
    return { goal: toView(toGoal(row, tz), today), xp };
  });
}

export async function deleteProgress(userId: string, goalId: string, entryId: string): Promise<boolean> {
  const rows = await query<{ id: string }>(
    "delete from goal_progress where user_id = $1 and goal_id = $2 and id = $3 returning id",
    [userId, goalId, entryId],
  );
  return rows.length > 0;
}
