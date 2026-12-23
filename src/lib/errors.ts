/** A broken business rule (for example "already 5 tasks today"). Becomes a 4xx response. */
export class RuleError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 404 | 409 = 409,
  ) {
    super(message);
    this.name = "RuleError";
  }
}
