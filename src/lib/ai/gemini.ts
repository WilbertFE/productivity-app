import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { AiError, type AiProvider, type JsonRequest } from "./provider";

// Gemini through Google's free tier (Google AI Studio key). Server only.
// The key is read from GEMINI_API_KEY and never leaves the server. The model
// name comes from GEMINI_MODEL so it can be changed without a code change.
//
// Privacy note: on the free tier Google may use prompts to improve its products.
// That is why the review prompt holds only numbers and goal titles (prompt.ts).

/**
 * NOT VERIFIED: this name comes from third-party write-ups and the SDK's own
 * doc comments, not from a model-list call with a real key. If Gemini answers
 * "model not found", set GEMINI_MODEL to a current Flash model in AI Studio.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function kindOf(err: unknown): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof ApiError) {
    if (err.status === 429) return new AiError("quota", "Gemini quota reached");
    if (err.status === 404 || err.status === 400) return new AiError("bad_model", `Gemini rejected the request (${err.status})`);
    return new AiError("failed", `Gemini error ${err.status}`);
  }
  if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) return new AiError("timeout", "Gemini timed out");
  return new AiError("failed", "Gemini request failed");
}

async function once(req: JsonRequest, apiKey: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: req.timeoutMs } });
  const response = await ai.models.generateContent({
    model: geminiModel(),
    contents: req.prompt,
    config: {
      systemInstruction: req.system,
      responseMimeType: "application/json",
      responseJsonSchema: req.jsonSchema,
      temperature: 0.4,
      maxOutputTokens: 1024,
      abortSignal: AbortSignal.timeout(req.timeoutMs),
    },
  });
  const text = response.text;
  if (!text) throw new AiError("bad_output", "Gemini returned no text");
  return text;
}

export const geminiProvider: AiProvider = {
  name: "gemini",
  async generateJson(req) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new AiError("no_key", "GEMINI_API_KEY is not set");
    // One retry, only for a short hiccup. A wrong model, a quota stop or an empty reply is final.
    try {
      return await once(req, apiKey);
    } catch (first) {
      const err = kindOf(first);
      if (err.kind !== "timeout" && err.kind !== "failed") throw err;
      try {
        return await once(req, apiKey);
      } catch (second) {
        throw kindOf(second);
      }
    }
  },
};

/** The provider to use now, or null when there is no key (the basic summary is used then). */
export function activeProvider(): AiProvider | null {
  return hasGeminiKey() ? geminiProvider : null;
}
