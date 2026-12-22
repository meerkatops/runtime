// The loopback HTTP face: only Core's shell may call it, a write only from the shell's own page, and every
// refusal is JSON with a reason.
import { actionAt, runAction } from "./actions.mjs";
import { readBody } from "./body.mjs";
import { ConsoleError } from "./errors.mjs";
import { cardDetail, planDetail, planSummaries } from "./plans.mjs";
import { withRowhouse } from "./rowhouse.mjs";

/** Under the shell's 10 s wait for a first byte. */
const LIMIT_MS = 8_000;

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text), "cache-control": "no-store" });
  res.end(text);
}

/** Refuses a caller that is not the shell, or a page that is not the shell's. */
async function admit(req, { port, tokenHeader, tokenMatches, origins }) {
  if (req.headers.host !== `127.0.0.1:${String(port())}`) throw new ConsoleError("host_not_allowed", "Rowhouse answers only on its own loopback address.", 403);
  const token = req.headers[tokenHeader];
  if (typeof token !== "string" || !(await tokenMatches(token))) throw new ConsoleError("no_shell_token", "Only Runtime's shell may call Rowhouse.", 401);
  const origin = req.headers.origin;
  if (req.method === "POST" && origin === undefined) throw new ConsoleError("origin_not_allowed", "A write must come from Runtime's page.", 403);
  if (origin !== undefined && !origins.includes(origin)) throw new ConsoleError("origin_not_allowed", `A page from ${origin} cannot reach Rowhouse.`, 403);
}

function decoded(segment) {
  try {
    return decodeURIComponent(segment);
  } catch (cause) {
    throw new ConsoleError("not_found", `${segment} names nothing.`, 404, { cause });
  }
}

function allow(req, method) {
  if (req.method !== method) throw new ConsoleError("method_not_allowed", `This path takes ${method}.`, 405);
}

/** What the request asks for, as work for one Rowhouse process. A write's body is read first. */
async function route(req) {
  const { pathname } = new URL(req.url ?? "/", "http://rowhouse.invalid");
  const match = /^\/api\/plans(?:\/([^/]+))?$/.exec(pathname);
  if (match !== null) {
    allow(req, "GET");
    if (match[1] === undefined) return planSummaries;
    const plan = decoded(match[1]);
    return (call) => planDetail(call, plan);
  }
  const one = /^\/api\/plans\/([^/]+)\/cards\/([^/]+)$/.exec(pathname);
  if (one !== null) {
    allow(req, "GET");
    const [plan, card] = [decoded(one[1]), decoded(one[2])];
    return (call) => cardDetail(call, plan, card);
  }
  const found = actionAt(pathname);
  if (found === undefined) throw new ConsoleError("not_found", `Rowhouse has nothing at ${pathname}.`, 404);
  allow(req, "POST");
  const ids = found.ids.map(decoded);
  const body = await readBody(req);
  return (_call, tools) => runAction(tools, found.action, ids, body);
}

/**
 * @param {{ program: string, port: () => number, tokenHeader: string,
 *   tokenMatches: (given: string) => Promise<boolean>, origins: readonly string[], limitMs?: number }} options
 * @returns {import("node:http").RequestListener}
 */
export function apiHandler(options) {
  const { program, limitMs = LIMIT_MS } = options;
  return async (req, res) => {
    try {
      await admit(req, options);
      const work = await route(req);
      send(res, 200, await withRowhouse({ program, limitMs }, work));
    } catch (err) {
      const known = err instanceof ConsoleError;
      send(res, known ? err.status : 500, {
        ok: false,
        error: known ? err.code : "console_failed",
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  };
}
