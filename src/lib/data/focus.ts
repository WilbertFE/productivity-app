import "server-only";
import { query, run, lockUser, withTransaction } from "../db";
import { todayFor } from "../dates";
import { RuleError } from "../errors";
import { FocusError, creditMinutes, transition, type FocusAction, type SessionState } from "../focus/session";
import { pomodoro } from "../focus/pomodoro";
import { countsAsStudy, type SessionConfig } from "../focus/presets";
import type { FocusResponse, FocusSession } from "../focus/types";
import { getHabitByKey } from "./habits";
import { logHabitTx } from "./habit-logs";
import { awardXp } from "./xp";

interface Row {
  id: string;
  task_id: string | null;
  task_title: string | null;
  method: string;
  config: SessionConfig;
  phase: string;
  round: number;
  phase_started_at: Date;
  paused_at: Date | null;
  paused_ms: number;
  status: "running" | "paused" | "stopped";
}

const SELECT = `select f.id, f.task_id, t.title as task_title, f.method, f.config, f.phase, f.round,
                       f.phase_started_at, f.paused_at, f.paused_ms, f.status
                  from focus_sessions f left join tasks t on t.id = f.task_id`;

const toSession = (r: Row): FocusSession => ({
  id: r.id,
  taskId: r.task_id,
  taskTitle: r.task_title,
  method: r.method,
  config: r.config,
  phase: r.phase,
  round: r.round,
  phaseStartedAt: r.phase_started_at.toISOString(),
  pausedAt: r.paused_at?.toISOString() ?? null,
  pausedMs: r.paused_ms,
  status: r.status === "paused" ? "paused" : "running",
});

const toState = (r: Row): SessionState => ({
  phase: r.phase,
  round: r.round,
  phaseStartedAt: r.phase_started_at.getTime(),
  pausedAt: r.paused_at?.getTime() ?? null,
  pausedMs: r.paused_ms,
  status: r.status,
});

export async function getActiveSession(userId: string): Promise<FocusSession | null> {
  const rows = await query<Row>(`${SELECT} where f.user_id = $1 and f.status <> 'stopped' order by f.created_at desc limit 1`, [userId]);
  return rows[0] ? toSession(rows[0]) : null;
}

/** The settings of the most recent session, to preselect the same lengths next time. */
export async function getLastSessionConfig(userId: string): Promise<SessionConfig | null> {
  const rows = await query<{ config: SessionConfig }>("select config from focus_sessions where user_id = $1 order by created_at desc limit 1", [userId]);
  return rows[0]?.config ?? null;
}

/** Study minutes the timer added on `day` (not the ones typed in by hand). */
export async function timerMinutesOn(userId: string, day: string): Promise<number> {
  const rows = await query<{ n: number }>(
    "select coalesce(sum(value), 0)::float8 as n from habit_logs where user_id = $1 and day = $2 and source = 'timer'",
    [userId, day],
  );
  return rows[0]?.n ?? 0;
}

/** The active session together with the server's clock, so the client can correct for its own. */
export async function getFocusState(userId: string): Promise<{ session: FocusSession | null; serverNow: number }> {
  const session = await getActiveSession(userId);
  return { session, serverNow: Date.now() };
}

export async function startSession(userId: string, taskId: string | null, config: SessionConfig): Promise<FocusSession> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const [active] = await run<{ id: string }>(client, "select id from focus_sessions where user_id = $1 and status <> 'stopped' limit 1", [userId]);
    if (active) throw new RuleError("A focus session is already running");
    if (taskId) {
      const [task] = await run<{ id: string }>(client, "select id from tasks where id = $1 and user_id = $2", [taskId, userId]);
      if (!task) throw new RuleError("Task not found", 404);
    }
    const [row] = await run<{ id: string }>(
      client,
      `insert into focus_sessions (user_id, task_id, method, config, phase, round, phase_started_at, status)
       values ($1, $2, $3, $4::jsonb, $5, 1, now(), 'running') returning id`,
      [userId, taskId, pomodoro.id, JSON.stringify(config), pomodoro.firstPhase],
    );
    const [created] = await run<Row>(client, `${SELECT} where f.id = $1`, [row.id]);
    return toSession(created);
  });
}

/**
 * Applies pause / resume / advance / skip / stop. The pure rules live in
 * lib/focus/session.ts; this saves the result and adds finished focus time to
 * the Study habit (once per session round) and awards XP for a completed block.
 */
export async function actOnSession(userId: string, id: string, action: FocusAction, tz: string): Promise<FocusResponse> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const [row] = await run<Row>(client, `${SELECT} where f.id = $1 and f.user_id = $2 for update of f`, [id, userId]);
    if (!row) throw new RuleError("Focus session not found", 404);

    const now = Date.now();
    let result;
    try {
      result = transition(pomodoro, row.config, toState(row), action, now);
    } catch (err) {
      if (err instanceof FocusError) throw new RuleError(err.message, 409);
      throw err;
    }

    const s = result.state;
    await client.query(
      `update focus_sessions set phase = $2, round = $3, phase_started_at = $4, paused_at = $5,
              paused_ms = $6, status = $7, ended_at = case when $7 = 'stopped' then now() else ended_at end
        where id = $1`,
      [id, s.phase, s.round, new Date(s.phaseStartedAt), s.pausedAt === null ? null : new Date(s.pausedAt), s.pausedMs, s.status],
    );

    // Credit the block that just ended, tied to the round it was in before the move.
    let xp = 0;
    let studyMinutes = 0;
    const minutes = creditMinutes(result.focusMs, result.completed, pomodoro.phaseLengthMs(row.config, row.phase));
    // A session switched to "not study" adds no study time and no XP.
    if (minutes >= 1 && countsAsStudy(row.config)) {
      const day = todayFor(tz, new Date(now));
      const ref = `${id}:${row.round}`;
      const study = await getHabitByKey(userId, "study", client);
      if (study && study.type === "duration") {
        try {
          const logged = await logHabitTx(client, userId, study, { day, value: minutes, source: "timer", sessionRef: ref }, day);
          xp += logged.xp;
          studyMinutes = minutes;
        } catch (err) {
          if (!(err instanceof RuleError)) throw err; // "already added" is fine
        }
      }
      if (result.completed) xp += await awardXp(client, userId, "focus", ref, day);
    }

    const [after] = await run<Row>(client, `${SELECT} where f.id = $1`, [id]);
    return { session: s.status === "stopped" ? null : toSession(after), serverNow: now, xp, studyMinutes };
  });
}
