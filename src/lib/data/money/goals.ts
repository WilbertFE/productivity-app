import "server-only";
import { query, run, withTransaction, lockUser } from "../../db";
import { RuleError } from "../../errors";
import type { Transaction } from "../../money/types";
import type { GoalContribution, GoalCreate, GoalPatch } from "../../validation/money";
import { insertTransaction } from "./transactions";

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  deadline: string | null;
  archived: boolean;
  /** Everything put aside for it so far. */
  saved: number;
  /** saved / target as a whole percent, capped at 100. */
  percent: number;
  reached: boolean;
}

interface Row {
  id: string;
  name: string;
  target_amount: number;
  deadline: string | null;
  archived: boolean;
  saved: number;
}

const SELECT = `select g.id, g.name, g.target_amount, g.deadline, g.archived,
       coalesce((select sum(t.amount) from money_transactions t where t.goal_id = g.id and t.kind = 'saving'), 0) as saved
  from money_goals g`;

const toGoal = (r: Row): Goal => {
  const target = Number(r.target_amount);
  const saved = Number(r.saved);
  return {
    id: r.id,
    name: r.name,
    targetAmount: target,
    deadline: r.deadline,
    archived: r.archived,
    saved,
    percent: Math.min(100, Math.round((saved / target) * 100)),
    reached: saved >= target,
  };
};

export async function listGoals(userId: string): Promise<Goal[]> {
  const rows = await query<Row>(`${SELECT} where g.user_id = $1 order by g.archived, g.created_at`, [userId]);
  return rows.map(toGoal);
}

async function getGoal(userId: string, id: string): Promise<Goal> {
  const rows = await query<Row>(`${SELECT} where g.user_id = $1 and g.id = $2`, [userId, id]);
  if (!rows[0]) throw new RuleError("Goal not found", 404);
  return toGoal(rows[0]);
}

export async function createGoal(userId: string, input: GoalCreate): Promise<Goal> {
  const rows = await query<{ id: string }>(
    "insert into money_goals (user_id, name, target_amount, deadline) values ($1, $2, $3, $4) returning id",
    [userId, input.name, input.targetAmount, input.deadline ?? null],
  );
  return getGoal(userId, rows[0].id);
}

export async function updateGoal(userId: string, id: string, patch: GoalPatch): Promise<Goal> {
  const cur = await getGoal(userId, id);
  await query(
    "update money_goals set name = $3, target_amount = $4, deadline = $5, archived = $6 where id = $1 and user_id = $2",
    [
      id,
      userId,
      patch.name ?? cur.name,
      patch.targetAmount ?? cur.targetAmount,
      patch.deadline === undefined ? cur.deadline : patch.deadline,
      patch.archived ?? cur.archived,
    ],
  );
  return getGoal(userId, id);
}

/** A goal with money put aside is archived instead, so your wallet history still adds up. */
export async function deleteGoal(userId: string, id: string): Promise<void> {
  await withTransaction(async (client) => {
    const used = await run(client, "select 1 from money_transactions where user_id = $1 and goal_id = $2 limit 1", [userId, id]);
    if (used.length > 0) throw new RuleError("This goal has savings in it. Archive it instead.", 409);
    const gone = await run(client, "delete from money_goals where id = $1 and user_id = $2 returning id", [id, userId]);
    if (gone.length === 0) throw new RuleError("Goal not found", 404);
  });
}

/** Puts money aside: an entry that leaves a wallet and lands in the goal. */
export async function contributeToGoal(userId: string, id: string, input: GoalContribution, today: string): Promise<Transaction> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const found = await run<{ archived: boolean }>(client, "select archived from money_goals where id = $1 and user_id = $2", [id, userId]);
    if (!found[0]) throw new RuleError("Goal not found", 404);
    if (found[0].archived) throw new RuleError("This goal is archived", 409);
    return insertTransaction(client, userId, {
      kind: "saving",
      walletId: input.walletId,
      goalId: id,
      amount: input.amount,
      day: input.day ?? today,
    });
  });
}
