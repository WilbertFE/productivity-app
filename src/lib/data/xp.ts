import "server-only";
import { query, run, type Queryable } from "../db";
import { XP, type XpKind } from "../rewards";

/**
 * Awards XP once per (kind, ref). Returns the amount added, or 0 if this
 * exact thing was already rewarded.
 */
export async function awardXp(db: Queryable, userId: string, kind: XpKind, ref: string, day: string): Promise<number> {
  const rows = await run<{ amount: number }>(
    db,
    `insert into xp_events (user_id, kind, ref, amount, day) values ($1, $2, $3, $4, $5)
     on conflict (user_id, kind, ref) do nothing
     returning amount`,
    [userId, kind, ref, XP[kind], day],
  );
  return rows[0]?.amount ?? 0;
}

export async function getXpSummary(userId: string, today: string): Promise<{ total: number; today: number }> {
  const rows = await query<{ total: number; today: number }>(
    `select coalesce(sum(amount), 0) as total,
            coalesce(sum(amount) filter (where day = $2), 0) as today
       from xp_events where user_id = $1`,
    [userId, today],
  );
  return { total: Number(rows[0].total), today: Number(rows[0].today) };
}
