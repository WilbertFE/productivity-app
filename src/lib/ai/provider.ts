// A tiny seam between the app and whichever AI service writes text for it.
// Today that is Gemini's free tier (gemini.ts). Swapping to another service
// (for example paid Claude) means adding one more file that implements this
// interface; nothing that calls it has to change.

export type AiErrorKind = "no_key" | "timeout" | "quota" | "bad_model" | "bad_output" | "failed";

export class AiError extends Error {
  constructor(
    public readonly kind: AiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export interface JsonRequest {
  system: string;
  prompt: string;
  /** A JSON Schema the reply must follow (already trimmed to what the service accepts). */
  jsonSchema: Record<string, unknown>;
  timeoutMs: number;
}

export interface AiProvider {
  /** Shown to the user, for example "gemini". */
  readonly name: "gemini";
  /** Returns the raw JSON text the model wrote. Throws AiError on any failure. */
  generateJson(req: JsonRequest): Promise<string>;
}
