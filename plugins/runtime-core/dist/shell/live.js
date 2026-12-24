import { request } from "node:http";
import { readBody } from "../core/body.js";
import { sameOriginHref } from "../core/href.js";
import { pluginAsset } from "./assets.js";
import { ownAgent } from "./own-agent.js";
import { SHELL_TOKEN_HEADER } from "./token.js";
const KEY = Symbol.for("runtime-core.live-shell");
const ASK_MS = 2_000;
const ASK_BYTES = 256 * 1024;
export function setLiveShell(shell) {
    if (shell === undefined)
        delete globalThis[KEY];
    else
        globalThis[KEY] = shell;
}
export function liveShell() {
    return globalThis[KEY];
}
export function readAsset(path) {
    const shell = liveShell();
    if (shell === undefined)
        return undefined;
    try {
        return pluginAsset(shell.registry, path).body.toString("utf8");
    }
    catch (err) {
        if (err instanceof Error && "code" in err)
            return undefined;
        throw err;
    }
}
export function askPiece(plugin, path) {
    const shell = liveShell();
    const api = shell?.registry.live(plugin)?.manifest.api;
    if (shell === undefined || api === undefined)
        return Promise.resolve({ ok: false, why: `${plugin} is not running with an api.` });
    const under = sameOriginHref(`/api/${path.replace(/^\/+/, "")}`);
    if (under === undefined || !under.startsWith("/api/"))
        return Promise.resolve({ ok: false, why: `${plugin}'s path ${path} leaves its api.` });
    const target = new URL(under, api);
    return new Promise((done) => {
        const req = request(target, { method: "GET", timeout: ASK_MS, agent: ownAgent, headers: { [SHELL_TOKEN_HEADER]: shell.token(), accept: "application/json" } }, (res) => {
            readBody(res, { maxBytes: ASK_BYTES, timeoutMs: ASK_MS }).then((raw) => {
                try {
                    const body = JSON.parse(raw.toString("utf8"));
                    if (typeof body === "object" && body !== null && !Array.isArray(body) && body["ok"] === true)
                        done({ ok: true, body: body });
                    else
                        done({ ok: false, why: `${plugin} answered ${path} with HTTP ${String(res.statusCode)} and no { ok: true }.` });
                }
                catch {
                    done({ ok: false, why: `${plugin} answered ${path} with HTTP ${String(res.statusCode)} and no JSON.` });
                }
            }, (err) => { req.destroy(); done({ ok: false, why: `${plugin}'s answer to ${path} was not read: ${err instanceof Error ? err.message : String(err)}` }); });
        });
        req.on("timeout", () => { req.destroy(new Error("timed out")); });
        req.on("error", (err) => { done({ ok: false, why: `${plugin} did not answer ${path}: ${err.message}.` }); });
        req.end();
    });
}
//# sourceMappingURL=live.js.map