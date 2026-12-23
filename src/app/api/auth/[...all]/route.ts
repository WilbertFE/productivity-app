import { getAuth } from "@/lib/auth";

// Better Auth's own handler (sign-in, sign-out, session). Sign-up is disabled.
const handler = (request: Request) => getAuth().handler(request);

export const GET = handler;
export const POST = handler;
