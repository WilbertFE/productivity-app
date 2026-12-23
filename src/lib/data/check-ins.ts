import "server-only";
import { addDays } from "../dates";
import { query, run, withTransaction, lockUser } from "../db";
import { RuleError } from "../errors";
import { checkInStats, type CheckInStats } from "../checkin/streak";
import type { CheckIn } from "../checkin/types";
import type { CheckInCreate, CheckInPatch } from "../validation/check-in";
import { awardXp } from "./xp";

export type { CheckIn };

interface Row {
  day: string;
  mood: number | null;
  energy: number | null;
  note: string | null;
}

const COLUMNS = "day, mood, energy, note";

const toCheckIn = (r: Row): CheckIn => ({ day: r.day, mood: r.mood, energy: r.energy, note: r.note });

export async function getCheckIn(userId: string, day: string): Promise<CheckIn | null> {
  const rows = await query<Row>(`select ${COLUMNS} from check_ins where user_id = $1 and day = $2`, [userId, day]);
  return rows[0] ? toCheckIn(rows[0]) : null;
}

export async function listCheckIns(userId: string, from: string, to: string): Promise<CheckIn[]> {
  const rows = await query<Row>(
    `select ${COLUMNS} from check_ins where user_id = $1 and day between $2 and $3 order by day`,
    [userId, from, to],
  );
  return rows.map(toCheckIn);
}

/** Today's check-in plus show-up streaks. */
export async function getCheckInSummary(
  userId: string,
  today: string,
): Promise<{ today: CheckIn | null; stats: CheckInStats }> {
  const rows = await query<Row>(`select ${COLUMNS} from check_ins where user_id = $1 and day <= $2 order by day`, [
    userId,
    today,
  ]);
  return {
    today: rows.find((r) => r.day === today) ? toCheckIn(rows.find((r) => r.day === today)!) : null,
    stats: checkInStats(
      rows.map((r) => r.day),
      today,
    ),
  };
}

/** Checks in for today. Doing it twice changes nothing and earns nothing extra. */
export async function checkInToday(
  userId: string,
  today: string,
  extras: CheckInCreate,
): Promise<{ checkIn: CheckIn; xp: number }> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    await client.query(
      `insert into check_ins (user_id, day, mood, energy, note) values ($1, $2, $3, $4, $5)
       on conflict (user_id, day) do nothing`,
      [userId, today, extras.mood ?? null, extras.energy ?? null, extras.note || null],
    );
    const [row] = await run<Row>(client, `select ${COLUMNS} from check_ins where user_id = $1 and day = $2`, [
      userId,
      today,
    ]);
    const xp = await awardXp(client, userId, "checkin", today, today);
    return { checkIn: toCheckIn(row), xp };
  });
}

export async function updateCheckIn(userId: string, today: string, patch: CheckInPatch): Promise<CheckIn> {
  const sets: string[] = [];
  const params: unknown[] = [userId, today];
  for (const key of ["mood", "energy", "note"] as const) {
    if (patch[key] === undefined) continue;
    params.push(key === "note" ? patch.note || null : patch[key]);
    sets.push(`${key} = $${params.length}`);
  }
  const rows = await query<Row>(
    `update check_ins set ${sets.join(", ")} where user_id = $1 and day = $2 returning ${COLUMNS}`,
    params,
  );
  if (!rows[0]) throw new RuleError("Check in first", 409);
  return toCheckIn(rows[0]);
}

/** Undo today's check-in. XP that was already earned stays. */
export async function deleteCheckIn(userId: string, today: string): Promise<boolean> {
  const rows = await query("delete from check_ins where user_id = $1 and day = $2 returning day", [userId, today]);
  return rows.length > 0;
}

/** Days with a check-in in the last `days` days, newest last (for the progress page). */
export async function recentCheckIns(userId: string, today: string, days: number): Promise<CheckIn[]> {
  return listCheckIns(userId, addDays(today, -(days - 1)), today);
}
