import { finished } from "node:stream";

import { ConsoleError } from "./errors.mjs";

const MAX_BYTES = 64 * 1024;
const LIMIT_MS = 5_000;

const DRAIN_MS = 1_000;

/**
 * The body's text. A refusal leaves `req` open and flowing: destroying it would take the socket the
 * answer has to go out on.
 */
function text(req, maxBytes) {
  return new Promise((done, fail) => {
    const chunks = [];
    let size = 0;
    const settle = (error) => {
      clearTimeout(timer);
      req.off("data", take);
      if (error) fail(error);
      else done(Buffer.concat(chunks).toString("utf8"));
    };
    const take = (chunk) => {
      size += chunk.length;
      if (size > maxBytes) settle(new ConsoleError("body_too_large", `A request's body is at most ${String(maxBytes)} bytes.`, 413));
      else chunks.push(chunk);
    };
    const timer = setTimeout(() => settle(new ConsoleError("body_timeout", "The request's body did not arrive in time.", 408)), LIMIT_MS);
    finished(req, (cause) => settle(cause && new ConsoleError("bad_body", "The request's body was cut off.", 400, { cause })));
    req.on("data", take);
  });
}

/**
 * Reads what is left of an answered request and keeps none of it, then calls `done`. Closing with bytes
 * unread resets the connection, which can lose the answer; a sender that never finishes gets `DRAIN_MS`.
 * @param {import("node:http").IncomingMessage} req
 * @param {() => void} done
 */
export function discardBody(req, done) {
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    done();
  };
  const timer = setTimeout(end, DRAIN_MS);
  finished(req, end);
  req.resume();
}

/** A write is sent as JSON; a charset or other parameter may follow the type. */
function requireJson(req) {
  const [type] = (req.headers["content-type"] ?? "").split(";");
  if (type.trim().toLowerCase() !== "application/json") throw new ConsoleError("unsupported_media_type", "A write's body is sent as application/json.", 415);
}

/**
 * @param {import("node:http").IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<Record<string, unknown>>} {} for an empty body
 */
export async function readBody(req, maxBytes = MAX_BYTES) {
  requireJson(req);
  const body = await text(req, maxBytes);
  let parsed;
  try {
    parsed = JSON.parse(body || "{}");
  } catch (cause) {
    throw new ConsoleError("bad_body", "The request's body is not JSON.", 400, { cause });
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new ConsoleError("bad_body", "The request's body is not a JSON object.", 400);
  return parsed;
}
