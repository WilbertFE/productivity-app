import "server-only";
import { query } from "../db";
import type { Subscription } from "../reminders/dispatch";

export async function saveSubscription(userId: string, sub: Subscription): Promise<void> {
  await query(
    `insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth],
  );
}

export async function removeSubscription(userId: string, endpoint: string): Promise<void> {
  await query("delete from push_subscriptions where user_id = $1 and endpoint = $2", [userId, endpoint]);
}
