import { z } from "zod";

const endpoint = z.url().max(2000).startsWith("https://");

export const pushSubscribeSchema = z.object({
  endpoint,
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export const pushUnsubscribeSchema = z.object({ endpoint });
