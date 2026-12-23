import { Pool } from "pg";

/**
 * Builds a pg Pool without connecting. Shared by the app (via db.ts) and the
 * local scripts. Supabase poolers need TLS, but their certificate chain is not
 * in Node's CA store, so verification is relaxed for non-local hosts.
 */
export function createPool(connectionString: string | undefined, max = 3): Pool {
  const local = !connectionString || /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  return new Pool({
    connectionString,
    max,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
}
