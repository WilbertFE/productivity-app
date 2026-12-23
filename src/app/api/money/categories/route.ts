import { NextResponse } from "next/server";
import { parseBody, withRules } from "@/lib/api";
import { requireApiSession } from "@/lib/session";
import { createCategory, listCategories } from "@/lib/data/money/categories";
import { categoryCreateSchema } from "@/lib/validation/money";

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json(await listCategories(auth.userId));
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const body = await parseBody(request, categoryCreateSchema);
  if (!body.ok) return body.response;
  return withRules(async () => NextResponse.json(await createCategory(auth.userId, body.data), { status: 201 }));
}
