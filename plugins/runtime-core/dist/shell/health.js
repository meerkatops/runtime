import { request } from "node:http";
import { readBody } from "../core/body.js";
function asHealth(text) {
    try {
        const v = JSON.parse(text);
        return v.service === "runtime-shell" && typeof v.pid === "number" && typeof v.core === "string" && typeof v.contractVersion === "string" ? v : undefined;
    }
    catch {
        return undefined;
    }
}
export function probeShell(port, timeoutMs) {
    return new Promise((done) => {
        const req = request({ host: "127.0.0.1", port, path: "/health", headers: { host: `localhost:${String(port)}` }, timeout: timeoutMs }, (res) => {
            readBody(res, { maxBytes: 4_096, timeoutMs }).then((body) => {
                const text = body.toString("utf8");
                const health = asHealth(text);
                done(health === undefined ? { kind: "stranger", said: `HTTP ${String(res.statusCode)} ${text.slice(0, 120)}`.trim() } : { kind: "shell", health });
            }, () => { done({ kind: "stranger", said: `HTTP ${String(res.statusCode)} with an answer that is not a shell's` }); });
        });
        req.on("timeout", () => { req.destroy(); done({ kind: "silent" }); });
        req.on("error", (err) => { done(err.code === "ECONNREFUSED" ? { kind: "none" } : { kind: "silent" }); });
        req.end();
    });
}
//# sourceMappingURL=health.js.map