import { request } from "node:http";
import { readBody } from "../core/body.js";
import { isRefusal } from "../core/refusal.js";
import { PAGE_CONTRACT } from "./contract.js";
import { ownAgent } from "./own-agent.js";
export function shellHealth(of) {
    return { ok: true, service: "runtime-shell", pid: process.pid, core: of.core, contractVersion: PAGE_CONTRACT, startedAt: of.startedAt };
}
export function asHealth(text) {
    try {
        const v = JSON.parse(text);
        return v.service === "runtime-shell" && typeof v.pid === "number" && typeof v.core === "string" && typeof v.contractVersion === "string" ? v : undefined;
    }
    catch {
        return undefined;
    }
}
function refusedAnswer(status, text) {
    let refusal = {};
    try {
        refusal = JSON.parse(text);
    }
    catch { }
    if (refusal.error === "caller_not_checked")
        return { kind: "unchecked", why: `Runtime on this port says: ${String(refusal.detail)}` };
    const said = `HTTP ${String(status)} ${text.slice(0, 120)}`.trim();
    return refusal.error === "not_your_console" ? { kind: "stranger", said, turnedAway: true } : { kind: "stranger", said };
}
export function probeShell(port, timeoutMs, agent = ownAgent) {
    return new Promise((done) => {
        const req = request({ host: "127.0.0.1", port, path: "/health", headers: { host: `localhost:${String(port)}` }, timeout: timeoutMs, agent }, (res) => {
            readBody(res, { maxBytes: 4_096, timeoutMs }).then((body) => {
                const text = body.toString("utf8");
                const health = asHealth(text);
                done(health === undefined ? refusedAnswer(res.statusCode, text) : { kind: "shell", health });
            }, () => { done({ kind: "stranger", said: `HTTP ${String(res.statusCode)} with an answer that is not a shell's` }); });
        });
        req.on("timeout", () => { req.destroy(); done({ kind: "silent" }); });
        req.on("error", (err) => {
            if (isRefusal(err) && err.code === "process_not_checked")
                done({ kind: "unchecked", why: err.detail });
            else if (isRefusal(err) && err.code === "connection_lost")
                done({ kind: "unchecked", why: err.detail, lost: true });
            else if (isRefusal(err))
                done({ kind: "stranger", said: `nothing: ${err.detail} ${err.remedy}`, unaccepted: true });
            else
                done(err.code === "ECONNREFUSED" ? { kind: "none" } : { kind: "silent" });
        });
        req.end();
    });
}
//# sourceMappingURL=health.js.map