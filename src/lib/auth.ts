import "server-only";
import { createAuth, type Auth } from "./auth-factory";
import { getPool } from "./db";

// Built on first use so `next build` works without env vars.
let auth: Auth | undefined;

export function getAuth(): Auth {
  auth ??= createAuth(getPool(), { allowSignUp: false });
  return auth;
}
