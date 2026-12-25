import "server-only";
import { sendNotification } from "web-push";
import type { SendPush } from "./dispatch";

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}

export function pushConfigured(): boolean {
  return Boolean(vapidPublicKey() && process.env.VAPID_PRIVATE_KEY?.trim());
}

export const sendPush: SendPush = async (to, message, ttlSeconds) => {
  const url = process.env.BETTER_AUTH_URL ?? "";
  await sendNotification(to, JSON.stringify(message), {
    TTL: ttlSeconds,
    urgency: "high",
    vapidDetails: {
      // Push services want a contact address; the app's own URL, never an email.
      subject: url.startsWith("https://") ? url : "https://productivity-app.example.com",
      publicKey: vapidPublicKey()!,
      privateKey: process.env.VAPID_PRIVATE_KEY!.trim(),
    },
  });
};
