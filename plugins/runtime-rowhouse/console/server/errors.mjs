// The console's one error: a code, the reason a person reads, and the HTTP status it answers with.

export class ConsoleError extends Error {
  /**
   * @param {string} code
   * @param {string} reason
   * @param {number} status
   * @param {ErrorOptions & { details?: Record<string, unknown> }} [options] `details` are more fields of the answer
   */
  constructor(code, reason, status, options) {
    super(reason, options);
    this.name = "ConsoleError";
    this.code = code;
    this.status = status;
    this.details = options?.details;
  }
}
