// The loopback HTTP face: only Core's shell may call it, a write only from the shell's own page, and every
// refusal is JSON with a reason. The shared page's reads under /api/rowhouse/ answer refusals in their own shape.
import { actionAt, runAction } from "./actions.mjs";
import { discardBody, readBody } from "./body.mjs";
import { listArgs, listComments } from "./comments.mjs";
import { ConsoleError } from "./errors.mjs";
import { cardDetail, planDetail, planSummaries } from "./plans.mjs";
import { withRowhouse } from "./rowhouse.mjs";
import { SHARED_PREFIX, sharedFailure, sharedReadAt } from "./shared.mjs";

/** Under the shell's 10 s wait for a first byte. */
const LIMIT_MS = 8_000;

function send(res, status, body, headers = {}) {
  const text = JSON.stringify(body);
  const unread = !res.req.complete;
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text), "cache-control": "no-store", ...(unread ? { connection: "close" } : {}), ...headers });
  if (!unread) {
    res.end(text);
    return;
  }
  res.write(text);
  discardBody(res.req, () => res.end());
}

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

/** The request's path and query; one that is no URL, such as `//`, is refused. */
function urlOf(req) {
  try {
    return new URL(req.url ?? "/", "http://rowhouse.invalid");
  } catch (cause) {
    throw new ConsoleError("bad_request", "The request's path could not be read.", 400, { cause });
  }
}

function sharedRoute(req, { pathname, searchParams }) {
  const { tool, answer, args } = sharedReadAt(pathname);
  allow(req, "GET");
  const given = args(searchParams);
  const work = (_call, tools) => answer(tools.read, given);
  return { tool, work };
}

/** What the request asks for, as work for one Rowhouse process. A write's body is read first. */
async function route(req, { pathname, searchParams }) {
  const match = /^\/api\/plans(?:\/([^/]+))?$/.exec(pathname);
  // A POST to /api/plans itself is a write, create_plan.
  if (match !== null && !(match[1] === undefined && req.method === "POST")) {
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
  const comments = /^\/api\/plans\/([^/]+)\/comments$/.exec(pathname);
  if (comments !== null && req.method === "GET") {
    const args = { plan: decoded(comments[1]), ...listArgs(searchParams) };
    return (_call, tools) => listComments(tools, args);
  }
  const found = actionAt(pathname);
  if (found === undefined) throw new ConsoleError("not_found", `Rowhouse has nothing at ${pathname}.`, 404);
  allow(req, "POST");
  const ids = found.ids.map(decoded);
  const body = await readBody(req, found.action.maxBytes);
  return (_call, tools) => runAction(tools, found.action, ids, body);
}

function sendFailure(res, err, pathname, tool) {
  const known = err instanceof ConsoleError;
  const status = known ? err.status : 500;
  const code = known ? err.code : "console_failed";
  const reason = err instanceof Error ? err.message : String(err);
  if (!pathname.startsWith(SHARED_PREFIX)) return send(res, status, { ok: false, error: code, reason, ...(known ? err.details : {}) });
  const failed = sharedFailure({ status, code, reason, tool });
  return send(res, failed.status, failed.body, failed.headers);
}

/**
 * @param {{ program: string, port: () => number, tokenHeader: string,
 *   tokenMatches: (given: string) => Promise<boolean>, origins: readonly string[], limitMs?: number }} options
 * @returns {import("node:http").RequestListener}
 */
export function apiHandler(options) {
  const { program, limitMs = LIMIT_MS } = options;
  return async (req, res) => {
    let url;
    let tool;
    try {
      await admit(req, options);
      url = urlOf(req);
      const asked = url.pathname.startsWith(SHARED_PREFIX) ? sharedRoute(req, url) : { tool: undefined, work: await route(req, url) };
      tool = asked.tool;
      send(res, 200, await withRowhouse({ program, limitMs }, asked.work));
    } catch (err) {
      sendFailure(res, err, url?.pathname ?? "", tool);
    }
  };
}
