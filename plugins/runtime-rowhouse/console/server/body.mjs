// A write's body: one JSON object, bounded in size and time.
import { ConsoleError } from "./errors.mjs";

const MAX_BYTES = 64 * 1024;
const LIMIT_MS = 5_000;

async function text(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new ConsoleError("body_too_large", `A request's body is at most ${String(maxBytes)} bytes.`, 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * @param {import("node:http").IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<Record<string, unknown>>} {} for an empty body
 */
export async function readBody(req, maxBytes = MAX_BYTES) {
  const timer = setTimeout(() => req.destroy(new ConsoleError("body_timeout", "The request's body did not arrive in time.", 408)), LIMIT_MS);
  let parsed;
  try {
    parsed = JSON.parse((await text(req, maxBytes)) || "{}");
  } catch (cause) {
    if (cause instanceof ConsoleError) throw cause;
    throw new ConsoleError("bad_body", "The request's body is not JSON.", 400, { cause });
  } finally {
    clearTimeout(timer);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new ConsoleError("bad_body", "The request's body is not a JSON object.", 400);
  return parsed;
}
