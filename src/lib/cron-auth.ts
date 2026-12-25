import { createHash, timingSafeEqual } from "node:crypto";

/** True only for `Authorization: Bearer <CRON_SECRET>`, compared in constant time. */
export function isCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !authorization) return false;
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
