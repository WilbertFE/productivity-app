import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { RuleError } from "./errors";

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

export function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function fail(error: z.ZodError): { ok: false; response: NextResponse } {
  return {
    ok: false,
    response: NextResponse.json(
      { error: error.issues[0]?.message ?? "Invalid input", issues: error.issues },
      { status: 400 },
    ),
  };
}

/** Reads and validates a JSON body with Zod. */
export async function parseBody<T extends z.ZodType>(request: Request, schema: T): Promise<Parsed<z.infer<T>>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: badRequest("Body must be valid JSON") };
  }
  const result = schema.safeParse(raw);
  return result.success ? { ok: true, data: result.data } : fail(result.error);
}

/** Validates query-string params with Zod. */
export function parseQuery<T extends z.ZodType>(request: Request, schema: T): Parsed<z.infer<T>> {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const result = schema.safeParse(params);
  return result.success ? { ok: true, data: result.data } : fail(result.error);
}

export function parseId(id: string): Parsed<string> {
  const result = z.uuid().safeParse(id);
  return result.success ? { ok: true, data: result.data } : { ok: false, response: badRequest("Invalid id") };
}

/**
 * Runs a handler body and turns a broken business rule (RuleError) into its
 * 4xx response. Anything else is a real error and is rethrown.
 */
export async function withRules(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof RuleError) return badRequest(err.message, err.status);
    throw err;
  }
}

/** Postgres unique-violation. */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}
