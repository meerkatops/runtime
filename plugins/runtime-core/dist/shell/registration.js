import { join } from "node:path";
import { readJsonBody } from "../core/body.js";
import { checkDoor, sentByPage } from "../core/origin.js";
import { confinedRealPath, realPathOf } from "../core/paths.js";
import { refuse } from "../core/refusal.js";
import { agreementFit, PAGE_CONTRACT } from "./contract.js";
import { checkManifest } from "./manifest-check.js";
import { tokensEqual } from "./token.js";
const MAX_BYTES = 256 * 1024;
const REGISTER = { type: "object", required: ["manifest", "pid", "root"], properties: { manifest: { type: "object" }, pid: { type: "integer", minimum: 1 }, root: { type: "string", minLength: 1 } } };
const BEAT = { type: "object", required: ["plugin", "pid"], properties: { plugin: { type: "string", minLength: 1 }, pid: { type: "integer", minimum: 1 } } };
function explain(field) {
    switch (field) {
        case "": return ["This request's body is not a JSON object.", "Send a JSON object, as registerPlugin() does."];
        case "pid": return ["This request's pid is not a whole number above 0.", "Send the piece's own process.pid, as registerPlugin() does."];
        case "root": return ["This registration names no root.", "Send the piece's install folder as root, as registerPlugin() does."];
        case "plugin": return ["This request names no plugin.", "Send the piece's plugin name, as registerPlugin() does."];
        default: return undefined;
    }
}
const BODY = { maxBytes: MAX_BYTES, explain };
function admit(req, deps) {
    const address = req.socket.remoteAddress ?? "";
    if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address)) {
        throw refuse("not_loopback", "Only a process on this machine can add a piece.", "Register from the piece's own process on this machine.", 403);
    }
    if (sentByPage(req.headers) || checkDoor(req.method ?? "POST", req.headers, { port: deps.port, missingOrigin: "always", where: "" }) !== undefined) {
        throw refuse("origin_not_allowed", "A web page cannot add a piece to Runtime.", "Register from the piece's process with registerPlugin(); a browser never can.", 403);
    }
    const given = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1];
    if (given === undefined)
        throw refuse("no_shell_token", "This registration carried no shell token.", "Send the contents of ~/.runtime-core/shell-token as a Bearer token; registerPlugin() does.", 401);
    if (!tokensEqual(given, deps.token())) {
        throw refuse("wrong_shell_token", "This registration's shell token is not this machine's.", "Read ~/.runtime-core/shell-token again; if it was deleted, restart Runtime so the shell writes a new one.", 403);
    }
}
export async function registerDoor(req, deps) {
    admit(req, deps);
    const body = await readJsonBody(req, REGISTER, BODY);
    const manifest = checkManifest(body.manifest);
    const fit = agreementFit(manifest.contractVersion);
    if (fit !== "ok") {
        throw refuse("contract_mismatch", `${manifest.plugin} speaks page agreement ${manifest.contractVersion}; this Runtime (pid ${String(process.pid)}) speaks ${PAGE_CONTRACT}.`, fit === "piece_older" ? `Update ${manifest.plugin} with /plugin update ${manifest.plugin}.` : `Update runtime-core so it speaks agreement ${manifest.contractVersion}, then restart Runtime.`, 409);
    }
    const root = realPathOf(body.root);
    if (root === undefined || confinedRealPath(join(root, manifest.bundle), root) === undefined) {
        throw refuse("bundle_outside_install", `${manifest.plugin}'s bundle path leaves its install folder, or is not there.`, "Point bundle at a file inside the piece's own install folder.");
    }
    const entry = deps.registry.register(manifest, body.pid, root);
    return { ok: true, plugin: entry.plugin, pid: body.pid, instances: entry.instances.length };
}
export async function heartbeatDoor(req, deps) {
    admit(req, deps);
    const body = await readJsonBody(req, BEAT, BODY);
    if (deps.registry.heartbeat(body.plugin, body.pid) === "not_registered") {
        throw refuse("not_registered", `This Runtime (pid ${String(process.pid)}) has no registration for ${body.plugin} pid ${String(body.pid)}.`, "Register again; registerPlugin() does so on this answer, which follows a restart of Runtime.", 404);
    }
    return { ok: true, status: "live" };
}
export async function leaveDoor(req, deps) {
    admit(req, deps);
    const body = await readJsonBody(req, BEAT, BODY);
    return { ok: true, remaining: deps.registry.leave(body.plugin, body.pid) };
}
//# sourceMappingURL=registration.js.map