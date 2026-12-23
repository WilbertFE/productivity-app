import { z } from "zod";
import { AiError, type AiProvider } from "./provider";

// Turns a Zod schema into the JSON Schema an AI service accepts, asks the
// provider, then checks the reply with the same Zod schema. The reply is never
// trusted: invalid JSON or a wrong shape is an AiError, and the caller falls back.

/** Keys Gemini's JSON-schema mode does not accept (our Zod check still enforces them). */
const UNSUPPORTED = new Set(["$schema", "maxLength", "minLength", "pattern", "format", "default"]);

/** Removes keys the service rejects, at every depth. Pure. */
export function trimSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(trimSchema);
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node as Record<string, unknown>)
        .filter(([key]) => !UNSUPPORTED.has(key))
        .map(([key, value]) => [key, trimSchema(value)]),
    );
  }
  return node;
}

export function jsonSchemaFor(schema: z.ZodType): Record<string, unknown> {
  return trimSchema(z.toJSONSchema(schema, { target: "draft-7" })) as Record<string, unknown>;
}

/** Asks the provider for JSON and validates it. Throws AiError("bad_output") if it is not valid. */
export async function generateValidated<T extends z.ZodType>(
  provider: AiProvider,
  args: { system: string; prompt: string; schema: T; timeoutMs?: number },
): Promise<z.infer<T>> {
  const raw = await provider.generateJson({
    system: args.system,
    prompt: args.prompt,
    jsonSchema: jsonSchemaFor(args.schema),
    timeoutMs: args.timeoutMs ?? 25_000,
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AiError("bad_output", "The AI reply was not valid JSON");
  }
  const result = args.schema.safeParse(parsed);
  if (!result.success) throw new AiError("bad_output", "The AI reply did not match the expected shape");
  return result.data;
}
