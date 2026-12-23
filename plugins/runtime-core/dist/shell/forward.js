import { request } from "node:http";
import { sameOriginHref } from "../core/href.js";
import { checkDoor } from "../core/origin.js";
import { isRefusal, refuse } from "../core/refusal.js";
import { sendRefusal } from "./answer.js";
import { ownAgent } from "./own-agent.js";
import { SHELL_TOKEN_HEADER } from "./token.js";
const PREFIX = "/api/p/";
const HOP_BY_HOP = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "host"]);
function outgoing(headers, drop) {
    const listed = String(headers["connection"] ?? "").split(",").map((h) => h.trim().toLowerCase());
    const out = {};
    for (const [name, value] of Object.entries(headers)) {
        if (value === undefined || HOP_BY_HOP.has(name) || listed.includes(name) || drop.includes(name))
            continue;
        out[name] = value;
    }
    return out;
}
function restOf(raw) {
    const segments = raw.split("/");
    const decoded = [];
    for (const s of segments) {
        let d;
        try {
            d = decodeURIComponent(s);
        }
        catch {
            return undefined;
        }
        if (d === "" || d === "." || d === ".." || d.includes("/") || d.includes("\\"))
            return undefined;
        decoded.push(d);
    }
    return decoded[0]?.toLowerCase() === "core" ? "core" : decoded;
}
export async function forward(req, res, deps) {
    const url = new URL(req.url ?? "/", "http://shell.invalid");
    if (!url.pathname.startsWith(PREFIX))
        return false;
    const [plugin = "", ...restRaw] = req.url.slice(PREFIX.length).split("?")[0].split("/");
    const where = `http://localhost:${String(deps.port)}`;
    const refused = checkDoor(req.method ?? "GET", req.headers, { port: deps.port, missingOrigin: "safe-methods", where, sameOriginFetch: true,
        foreign: (origin) => [`A page from ${origin} cannot reach ${plugin}.`, `Use the page at ${where}.`] });
    if (refused !== undefined) {
        sendRefusal(res, refused);
        return true;
    }
    const rest = restOf(restRaw.join("/"));
    if (rest === "core") {
        sendRefusal(res, refuse("not_forwarded", `/api/p/${plugin}/core/ is core's own door on ${plugin}, and a page cannot call it.`, "A page never calls core's door on a piece; the workspace manager on Runtime's own page does that work.", 404));
        return true;
    }
    if (rest === undefined) {
        sendRefusal(res, refuse("not_forwarded", `/api/p/${plugin}/${restRaw.join("/")} leaves ${plugin}'s /api/ doors, and a page cannot call it.`, `Call a path under /api/p/${plugin}/ with no empty, . or .. segment.`, 404));
        return true;
    }
    const entry = deps.registry.live(plugin);
    if (entry === undefined) {
        const stale = deps.registry.list().some((e) => e.plugin === plugin);
        sendRefusal(res, stale ? refuse("piece_stale", `${plugin} is not running, so its pages are not shown.`, `Start a session with ${plugin} installed.`, 503)
            : refuse("no_such_plugin", `No running piece named ${plugin} is registered.`, `Start a session with ${plugin} installed so it registers, then reload.`, 404));
        return true;
    }
    const api = entry.manifest.api;
    if (api === undefined) {
        sendRefusal(res, refuse("no_api_registered", `${plugin} registered no api origin.`, `Add api to ${plugin}'s shell-manifest.json and restart the piece.`, 404));
        return true;
    }
    pipeTo(req, res, new URL(`/api/${rest.map(encodeURIComponent).join("/")}${url.search}`, api), plugin, deps);
    return true;
}
function pipeTo(req, res, target, plugin, deps) {
    const headers = { ...outgoing(req.headers, ["cookie", SHELL_TOKEN_HEADER]), [SHELL_TOKEN_HEADER]: deps.token() };
    const upstream = request(target, { method: req.method ?? "GET", headers, agent: ownAgent });
    const firstByte = setTimeout(() => {
        upstream.destroy();
        sendRefusal(res, refuse("piece_timed_out", `${plugin} did not start answering ${req.method ?? "GET"} ${target.pathname} within ${String((deps.firstByteMs ?? 10_000) / 1000)} s.`, `A save may have landed before ${plugin} stopped answering, so reload to see before you press again; if it keeps timing out, restart ${plugin}'s server.`, 504));
    }, deps.firstByteMs ?? 10_000);
    upstream.on("response", (answer) => {
        clearTimeout(firstByte);
        const back = outgoing(answer.headers, ["set-cookie", "location"]);
        const location = answer.headers.location === undefined ? undefined : sameOriginHref(answer.headers.location);
        res.writeHead(answer.statusCode ?? 502, location === undefined ? back : { ...back, location });
        res.flushHeaders();
        answer.on("error", () => { res.destroy(); });
        answer.on("close", () => { if (!answer.complete)
            res.destroy(); });
        answer.pipe(res);
    });
    upstream.on("error", (err) => {
        clearTimeout(firstByte);
        if (res.headersSent) {
            res.destroy();
            return;
        }
        if (isRefusal(err)) {
            sendRefusal(res, err);
            return;
        }
        sendRefusal(res, refuse("piece_unreachable", `${plugin} did not answer at ${target.origin}.`, `Start ${plugin}'s server (a session with it installed starts it), then reload to see whether a save landed before you retry.`, 502));
    });
    res.on("close", () => {
        clearTimeout(firstByte);
        if (!res.writableFinished)
            upstream.destroy();
    });
    req.pipe(upstream);
}
//# sourceMappingURL=forward.js.map