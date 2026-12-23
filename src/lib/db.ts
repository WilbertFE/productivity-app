import "server-only";
import type { Pool, PoolClient, QueryResultRow } from "pg";
import { isDemo } from "./demo";
import { createDemoPool } from "./demo-db";
import { createPool } from "./pool";

// Created on first use, so importing this module (for example during
// `next build`) never needs DATABASE_URL.
let pool: Pool | undefined;

export function getPool(): Pool {
  // Development only: an in-memory database with a dummy account (see demo.ts).
  if (isDemo()) return (pool ??= createDemoPool());
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is not set. See .env.example.");
    }
    pool = createPool(process.env.DATABASE_URL);
  }
  return pool;
}

/** Anything that can run a query: the pool, or one connection inside a transaction. */
export interface Queryable {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

/** Runs a query on `db` and returns the rows. */
export async function run<T = QueryResultRow>(db: Queryable, text: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query(text, params)).rows as T[];
}

export function query<T = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  return run<T>(getPool(), text, params);
}

/** Runs fn inside a transaction on one connection. */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}

/** Serialises writes for one user inside a transaction (cheap: single user). */
export async function lockUser(client: Queryable, userId: string): Promise<void> {
  await client.query("select pg_advisory_xact_lock(hashtext($1))", [userId]);
}
