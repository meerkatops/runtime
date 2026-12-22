import { readJsonBody } from "../core/body.js";
import { checkDoor } from "../core/origin.js";
import { isRefusal, refuse, writeDoorBody } from "../core/refusal.js";
import { projectsPost, workspacesPost, workspacesView } from "../workspaces/index.js";
import { sendJson, sendRefusal } from "./answer.js";
import { pluginAsset } from "./assets.js";
import { PAGE_CONTRACT } from "./contract.js";
import { heartbeatDoor, leaveDoor, registerDoor } from "./registration.js";
import { SHELL_ROUTES } from "./routes.js";
const ANY_JSON = { type: "object" };
function pageOrLocal(req, deps, missing = "always", foreign) {
    const where = `http://localhost:${String(deps.port)}`;
    const refused = checkDoor(req.method ?? "GET", req.headers, { port: deps.port, missingOrigin: missing, where, ...(foreign === undefined ? {} : { foreign: (o) => foreign(o, where) }) });
    if (refused !== undefined)
        throw refused;
}
const cannotReadPieces = (origin, where) => [`A page from ${origin} cannot read Runtime's pieces.`, `Open the list from Runtime's own page at ${where}.`];
const mayNotWrite = (origin) => [`Origin ${origin} may not write here.`, ""];
async function writeDoor(req, deps, write) {
    pageOrLocal(req, deps, "always", mayNotWrite);
    const body = await readJsonBody(req, ANY_JSON);
    return { ok: true, ...(await write(body)) };
}
const pieceList = (deps) => deps.registry.list().map((e) => ({
    plugin: e.plugin, version: e.manifest.version, contractVersion: e.manifest.contractVersion, mode: "local", status: e.status,
    ...(e.status === "stale" ? { why: `${e.plugin} is not running, so its pages are not shown.` } : {}),
    nav: e.manifest.nav, routes: e.manifest.routes, instances: e.instances,
}));
const HANDLERS = {
    "/health": { GET: async (_q, d) => ({ ok: true, service: "runtime-shell", pid: process.pid, core: d.core, contractVersion: PAGE_CONTRACT, startedAt: d.startedAt }) },
    "/api/shell": { GET: async (_q, d) => ({ ok: true, core: d.core, contract: PAGE_CONTRACT, pid: process.pid }) },
    "/api/plugins": { GET: async (q, d) => { pageOrLocal(q, d, "safe-methods", cannotReadPieces); return { ok: true, mode: "local", plugins: pieceList(d) }; } },
    "/api/plugins/register": { POST: (q, d) => registerDoor(q, d) },
    "/api/plugins/heartbeat": { POST: (q, d) => heartbeatDoor(q, d) },
    "/api/plugins/leave": { POST: (q, d) => leaveDoor(q, d) },
    "/api/workspaces": { GET: async (q, d) => { pageOrLocal(q, d, "safe-methods"); return { ok: true, ...workspacesView() }; }, POST: (q, d) => writeDoor(q, d, workspacesPost) },
    "/api/projects": { POST: (q, d) => writeDoor(q, d, projectsPost) },
};
function notAllowed(path, method, methods) {
    return refuse("method_not_allowed", `${path} answers ${methods.join(", ")}, not ${method}.`, `Call it with ${methods.join(" or ")}.`, 405);
}
export async function shellDoors(req, res, deps) {
    const path = new URL(req.url ?? "/", "http://shell.invalid").pathname;
    const method = req.method ?? "GET";
    try {
        if (path.startsWith("/plugin-assets/")) {
            if (method !== "GET" && method !== "HEAD")
                throw notAllowed("/plugin-assets", method, ["GET", "HEAD"]);
            const asset = pluginAsset(deps.registry, (req.url ?? "").split("?")[0].slice("/plugin-assets/".length));
            res.writeHead(200, asset.headers);
            res.end(method === "HEAD" ? undefined : asset.body);
            return true;
        }
        const door = HANDLERS[path];
        if (door === undefined) {
            if (!path.startsWith("/api/") || path.startsWith("/api/p/"))
                return false;
            throw refuse("not_found", `Runtime has no door at ${path}.`, `Runtime's doors are ${SHELL_ROUTES.map((r) => r.path).join(", ")}, and /api/p/<piece>/ for a piece's own.`, 404);
        }
        const handle = door[method];
        if (handle === undefined)
            throw notAllowed(path, method, Object.keys(door));
        sendJson(res, 200, await handle(req, deps));
    }
    catch (err) {
        if (!isRefusal(err))
            throw err;
        const write = method === "POST" && (path === "/api/workspaces" || path === "/api/projects");
        if (write && err.code !== "host_not_allowed" && err.code !== "body_too_large" && err.code !== "body_timed_out") {
            const said = err.code === "bad_body" ? refuse("bad_json", "expected a JSON object", "", 400) : err.code === "origin_not_allowed" ? err : refuse("not_saved", err.detail, "", err.status);
            sendJson(res, said.status, writeDoorBody(said));
        }
        else {
            sendRefusal(res, err);
        }
    }
    return true;
}
//# sourceMappingURL=doors.js.map