import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getAuth } from "./auth";
import { DEMO_USER_ID, isDemo } from "./demo";

export async function getSession() {
  // Read headers first: it marks the page as dynamic before anything can throw.
  const requestHeaders = await headers();
  // Development only: DEMO_MODE=true signs you in as the dummy account. Always
  // false in production (see demo.ts).
  if (isDemo()) return { user: { id: DEMO_USER_ID } };
  return getAuth().api.getSession({ headers: requestHeaders });
}

/**
 * For pages and layouts. Verifies the session on the server (the proxy only
 * does an optimistic cookie check) and redirects when signed out.
 */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  return { userId: session.user.id };
}

export type ApiAuth =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

/**
 * For route handlers. Usage:
 *   const auth = await requireApiSession();
 *   if (!auth.ok) return auth.response;
 */
export async function requireApiSession(): Promise<ApiAuth> {
  const session = await getSession();
  if (!session) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { ok: true, userId: session.user.id };
}
