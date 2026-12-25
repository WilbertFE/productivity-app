import { timeOfDay } from "../dates";

// Which reminders are due, and sending them. The database and the sender are
// passed in, so this runs against an in-memory database in tests.

interface Db {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface Subscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface PushMessage {
  title: string;
  body: string;
  /** A later notification with the same tag replaces this one. */
  tag: string;
  url: string;
}

/** Throws when the push service refuses; `statusCode` says why. */
export type SendPush = (to: Subscription, message: PushMessage, ttlSeconds: number) => Promise<void>;

interface DueTask {
  id: string;
  user_id: string;
  title: string;
  start_at: Date;
  timezone: string;
}

interface SubRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Sends to every device of a user. Devices that no longer exist are forgotten. */
export async function sendToUser(db: Db, send: SendPush, userId: string, message: PushMessage, ttlSeconds: number) {
  const { rows } = await db.query("select endpoint, p256dh, auth from push_subscriptions where user_id = $1", [userId]);
  let sent = 0;
  let failed = 0;
  for (const s of rows as SubRow[]) {
    try {
      await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, ttlSeconds);
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await db.query("delete from push_subscriptions where endpoint = $1", [s.endpoint]);
      } else {
        failed++;
        console.warn(`push failed${status ? ` (${status})` : ""}`);
      }
    }
  }
  return { sent, failed };
}

/**
 * Sends a reminder for every task whose time box starts within its reminder
 * window. Claiming and marking happen in one statement, so two runs at once
 * cannot notify twice.
 */
export async function dispatchReminders(db: Db, send: SendPush, now: Date = new Date()) {
  const { rows } = await db.query(
    `update tasks t set reminded_at = $1::timestamptz
      where t.done_at is null and t.reminded_at is null and t.remind_minutes is not null
        and t.start_at > $1::timestamptz
        and t.start_at <= $1::timestamptz + make_interval(mins => t.remind_minutes)
        and exists (select 1 from push_subscriptions s where s.user_id = t.user_id)
      returning t.id, t.user_id, t.title, t.start_at,
        coalesce((select u.timezone from user_settings u where u.user_id = t.user_id), 'UTC') as timezone`,
    [now.toISOString()],
  );

  let sent = 0;
  for (const task of rows as DueTask[]) {
    const start = new Date(task.start_at);
    const message = { title: task.title, body: `Starts at ${timeOfDay(start, task.timezone)}`, tag: `task-${task.id}`, url: "/today" };
    // No use delivering it after the task has started.
    const ttl = Math.max(60, Math.round((start.getTime() - now.getTime()) / 1000));
    const result = await sendToUser(db, send, task.user_id, message, ttl);
    sent += result.sent;
    // Nothing got through for a passing reason: try again next minute.
    if (result.sent === 0 && result.failed > 0) await db.query("update tasks set reminded_at = null where id = $1", [task.id]);
  }
  return { due: rows.length, sent };
}
