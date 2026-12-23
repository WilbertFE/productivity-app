// Demo mode: lets you click through every page with a dummy account and an
// in-memory database, before any real Supabase project exists.
//
// It is development-only on purpose. It turns off the sign-in check, so it
// must never be reachable in production: NODE_ENV is "production" for
// `next build` / `next start` and on Vercel, which forces it off here no
// matter what DEMO_MODE says.

export const DEMO_USER_ID = "demo-user";
export const DEMO_USER_EMAIL = "demo@example.com";

export function isDemo(): boolean {
  return process.env.DEMO_MODE === "true" && process.env.NODE_ENV !== "production";
}
