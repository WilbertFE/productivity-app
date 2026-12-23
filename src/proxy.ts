import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { isDemo } from "./lib/demo";

// Optimistic check only: it looks for a session cookie, nothing more. Every
// page and API route still verifies the session on the server.
export function proxy(request: NextRequest) {
  if (isDemo()) return NextResponse.next(); // development-only dummy account
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // API routes answer 401 themselves; /sign-in must stay reachable.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|sign-in).*)"],
};
