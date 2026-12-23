import { betterAuth } from "better-auth";
import type { Pool } from "pg";

/**
 * Builds the Better Auth instance. Public sign-up is disabled for the running
 * app; only scripts/create-user.ts passes allowSignUp: true (one-off, local).
 * Kept free of server-only/next imports so scripts can use it too.
 */
export function createAuth(pool: Pool, opts: { allowSignUp: boolean }) {
  return betterAuth({
    database: pool,
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true,
      disableSignUp: !opts.allowSignUp,
      minPasswordLength: 10,
    },
    // Stored in the database: in-memory limits do not work on serverless.
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"] },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
