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

/**
 * A write's reply, unless it was refused as made over something changed since the page read it: that is a 409 the
 * page tells apart, with what the spec's revision or the changed fields read now.
 * @template {{ text: string, structured?: any }} Reply
 * @param {Reply} reply
 * @returns {Reply}
 */
export function unlessStale(reply) {
  const { code, revision, expected_revision, current } = reply.structured ?? {};
  if (code !== "stale_revision" && code !== "stale_text") return reply;
  const details = code === "stale_text" ? { current } : { revision, expected_revision };
  throw new ConsoleError(code, reply.text, 409, { details });
}
