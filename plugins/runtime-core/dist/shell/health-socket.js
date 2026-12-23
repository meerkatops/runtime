import { chmodSync, lstatSync, renameSync, statSync, unlinkSync } from "node:fs";
import { createServer, request } from "node:http";
import { join } from "node:path";
import { readBody } from "../core/body.js";
import { machineRuntimeCoreDir } from "../core/paths.js";
import { asHealth } from "./health.js";
const MAX_PATH_BYTES = 103;
export function healthSocketPath(port) {
    return join(machineRuntimeCoreDir(), `shell-${String(port)}.sock`);
}
function statOf(path) {
    try {
        return lstatSync(path);
    }
    catch (err) {
        if (err.code === "ENOENT")
            return undefined;
        throw err;
    }
}
export async function serveHealthSocket(port, health, log) {
    chmodSync(machineRuntimeCoreDir(), 0o700);
    const path = healthSocketPath(port);
    const aside = join(machineRuntimeCoreDir(), `.s${String(process.pid)}`);
    const server = createServer((req, res) => {
        const found = req.method === "GET" && req.url === "/health";
        res.writeHead(found ? 200 : 404, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", connection: "close" });
        res.end(found ? JSON.stringify(health()) : "");
    });
    try {
        if (statOf(path) !== undefined)
            unlinkSync(path);
        if (Math.max(Buffer.byteLength(path), Buffer.byteLength(aside)) > MAX_PATH_BYTES)
            throw Object.assign(new Error("path too long"), { code: "ENAMETOOLONG" });
        if (statOf(aside) !== undefined)
            unlinkSync(aside);
        await new Promise((done, fail) => {
            server.once("error", fail);
            server.listen(aside, () => { server.off("error", fail); done(); });
        });
        chmodSync(aside, 0o600);
        renameSync(aside, path);
    }
    catch (err) {
        server.close();
        log(`health_socket_unavailable code=${err.code ?? "unknown"} path=${path}`);
        return () => { };
    }
    server.on("error", (err) => { log(`health_socket_failed code=${err.code ?? "unknown"}`); });
    const mine = lstatSync(path);
    return () => {
        server.closeAllConnections();
        server.close();
        const now = statOf(path);
        if (now?.ino === mine.ino && now.dev === mine.dev)
            unlinkSync(path);
    };
}
function privateFolder(dir) {
    try {
        const stat = statSync(dir);
        return stat.isDirectory() && stat.uid === process.getuid?.() && (stat.mode & 0o022) === 0;
    }
    catch {
        return false;
    }
}
function askOnce(socketPath, limitMs) {
    return new Promise((done) => {
        const failed = (err) => {
            if (err.name === "TimeoutError" || err.name === "AbortError")
                done({ kind: "silent" });
            else if (err.code === "ECONNREFUSED")
                done({ kind: "refused" });
            else if (err.code === "ENOENT")
                done({ kind: "absent" });
            else
                done({ kind: "unknown", why: err.code ?? err.message });
        };
        const req = request({ socketPath, path: "/health", agent: false, signal: AbortSignal.timeout(limitMs) }, (res) => {
            readBody(res, { maxBytes: 4_096, timeoutMs: limitMs }).then((body) => {
                const health = asHealth(body.toString("utf8"));
                done(health === undefined ? { kind: "unknown", why: "its answer is not a shell's" } : { kind: "alive", health });
            }, failed);
        });
        req.on("error", failed);
        req.end();
    });
}
export async function askHealthSocket(port, limitMs) {
    const path = healthSocketPath(port);
    const file = statOf(path);
    if (file === undefined || !file.isSocket() || file.uid !== process.getuid?.() || !privateFolder(machineRuntimeCoreDir()))
        return { kind: "absent" };
    let answer = await askOnce(path, limitMs);
    for (let again = 0; again < 2 && answer.kind === "refused"; again += 1) {
        await new Promise((r) => setTimeout(r, 300));
        answer = await askOnce(path, limitMs);
    }
    return answer;
}
//# sourceMappingURL=health-socket.js.map