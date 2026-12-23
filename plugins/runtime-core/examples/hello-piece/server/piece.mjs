// The example piece's process: its loopback api (greetings, the bell, its settings), the shell, its page.
// Every call must carry the shell token, which only the shell's forward adds; a write from a page must
// come from the shell's own origin.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

import { ensureShell, registerPlugin, SHELL_TOKEN_HEADER, shellOrigins, shellTokenMatches } from "@meerkatops/runtime-core/shell";

const MAX_BODY = 16 * 1024;

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text), "cache-control": "no-store" });
  res.end(text);
}

const refusal = (res, status, error, detail, remedy) => send(res, status, { ok: false, error, detail, remedy });

function readBody(req) {
  return new Promise((done, fail) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { fail(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { done(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { fail(new Error("not JSON")); } });
    req.on("error", fail);
  });
}

/** The api's state, kept in memory: this piece is an example, not a store. */
function state() {
  let next = 1;
  return { name: "world", greetings: new Map([["g0", "Hello"]]), add(label) { const id = `g${String(next++)}`; this.greetings.set(id, label); return id; } };
}

function handler(port, s) {
  // Every name the shell's page opens at: localhost, 127.0.0.1, [::1] and runtime.localhost.
  const origins = shellOrigins();
  const shellPage = origins[0];
  return async (req, res) => {
    if (req.headers.host !== `127.0.0.1:${String(port())}`) return refusal(res, 403, "host_not_allowed", "hello answers only on its own loopback address.", "Call it through Runtime's page.");
    const token = req.headers[SHELL_TOKEN_HEADER];
    if (typeof token !== "string" || !(await shellTokenMatches(token))) return refusal(res, 401, "no_shell_token", "Only Runtime's shell may call hello.", "Open hello's page in Runtime.");
    const origin = req.headers.origin;
    if (origin !== undefined && !origins.includes(origin)) return refusal(res, 403, "origin_not_allowed", `A page from ${String(origin)} cannot reach hello.`, `Use the page at ${shellPage}.`);
    const url = new URL(req.url ?? "/", "http://hello.invalid");
    const write = req.method === "POST";
    if (write && origin === undefined) return refusal(res, 403, "origin_not_allowed", "A write to hello must come from Runtime's page.", `Use the page at ${shellPage}.`);
    let body = {};
    if (write) {
      try { body = await readBody(req); } catch (err) { return refusal(res, 400, "bad_body", `This request's body is ${err.message}.`, "Send a JSON object of at most 16 KB."); }
    }
    switch (`${req.method} ${url.pathname}`) {
      case "GET /api/greetings":
        return send(res, 200, { ok: true, options: [...s.greetings].map(([id, label]) => ({ id, label })) });
      case "POST /api/greetings":
        if (body.op === "create" && typeof body.name === "string" && body.name.trim() !== "" && body.name.length <= 40) return send(res, 200, { ok: true, id: s.add(body.name.trim()) });
        if (body.op === "close" && typeof body.id === "string" && s.greetings.delete(body.id)) return send(res, 200, { ok: true });
        return refusal(res, 400, "bad_op", "A greetings change is { op: \"create\", name } (1 to 40 characters) or { op: \"close\", id } of a greeting that exists.", "Send one of those two.");
      case "GET /api/bell":
        return send(res, 200, { ok: true, items: [{ count: s.greetings.size, title: "greetings to read", href: "/hello" }] });
      case "GET /api/hello": {
        const picked = s.greetings.get(url.searchParams.get("greeting") ?? "");
        return send(res, 200, { ok: true, text: `${picked ?? "Hello"}, ${s.name}!` });
      }
      case "GET /api/settings":
        return send(res, 200, { ok: true, name: s.name });
      case "POST /api/settings":
        if (typeof body.name !== "string" || body.name.trim() === "" || body.name.length > 40) return refusal(res, 400, "bad_name", "The name hello greets is 1 to 40 characters.", "Type a shorter name, or one that is not blank.");
        s.name = body.name.trim();
        return send(res, 200, { ok: true, name: s.name });
      default:
        return refusal(res, 404, "not_found", `hello has no door at ${String(req.method)} ${url.pathname}.`, "Use hello's page.");
    }
  };
}

/** Starts hello's api on a free loopback port, makes sure the shell runs, and registers the page. */
export async function startPiece(root) {
  const s = state();
  let port = 0;
  const server = createServer((req, res) => {
    handler(() => port, s)(req, res).catch(() => { if (!res.headersSent) refusal(res, 500, "hello_failed", "hello could not answer.", "Restart the hello piece."); });
  });
  await new Promise((done) => { server.listen(0, "127.0.0.1", done); });
  port = server.address().port;
  const api = `http://127.0.0.1:${String(port)}`;
  const manifest = JSON.parse(readFileSync(join(root, "shell-manifest.json"), "utf8"));
  await ensureShell();
  const registration = await registerPlugin(manifest, { root, api });
  return {
    api,
    stop: async () => {
      await registration.stop();
      await new Promise((done) => { server.close(done); });
    },
  };
}
