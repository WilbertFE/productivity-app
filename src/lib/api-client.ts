/** Small fetch wrapper for client components talking to our own /api routes. */
export async function api<T = unknown>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const hasBody = init.body !== undefined;
  const res = await fetch(path, {
    method: init.method ?? "GET",
    headers: hasBody ? { "Content-Type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) throw new Error("You were signed out. Reload and sign in again.");
    throw new Error((data as { error?: string } | null)?.error ?? "Something went wrong");
  }
  return data as T;
}
