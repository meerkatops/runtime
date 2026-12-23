import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { endpoint, farEndIn, parseLsof, parseProc } from "./peer-rows.js";
const LSOF_MS = 5_000;
const LSOF_BYTES = 4 * 1024 * 1024;
export const MAX_WAITING = 2_048;
const DEADLINE_MS = 11_000;
export const MAX_PORTS = 100;
export function lsofRows(uid, ports, limitMs = LSOF_MS) {
    const args = ["-nP", "-w", "-a", "-u", String(uid), ...ports.map((p) => `-iTCP:${String(p)}`), "-sTCP:ESTABLISHED", "-FpfnT"];
    return new Promise((done, fail) => {
        execFile("/usr/sbin/lsof", args, { encoding: "utf8", env: { LC_ALL: "C", NODE_ENV: "production" }, timeout: limitMs, killSignal: "SIGKILL", maxBuffer: LSOF_BYTES }, (err, stdout, stderr) => {
            if (err !== null && !(err.code === 1 && err.killed !== true && stderr === "")) {
                fail(new Error(`lsof failed (${String(err.code ?? err.signal)})`, { cause: err }));
                return;
            }
            try {
                done(parseLsof(stdout));
            }
            catch (parse) {
                fail(new Error("lsof output was not read", { cause: parse }));
            }
        });
    });
}
async function procRows(uid) {
    const v4 = await readFile("/proc/net/tcp", "utf8");
    const v6 = await readFile("/proc/net/tcp6", "utf8").catch((err) => { if (err.code === "ENOENT")
        return ""; throw err; });
    return [...parseProc(v4, uid), ...parseProc(v6, uid)];
}
export function systemRows(system = process.platform, uid = process.getuid?.()) {
    return async (ports) => {
        if (uid === undefined || (system !== "darwin" && system !== "linux"))
            throw new Error(`no way to check a connection's account on ${system}`);
        return system === "linux" ? procRows(uid) : lsofRows(uid, ports);
    };
}
export function createPeerLookup(read = systemRows(), deadlineMs = DEADLINE_MS) {
    const waiting = new Set();
    let reading = false;
    const next = async () => {
        if (reading || waiting.size === 0)
            return;
        reading = true;
        const ports = [...new Set([...waiting].map((w) => w.ends.port))].slice(0, MAX_PORTS);
        const batch = [...waiting].filter((w) => ports.includes(w.ends.port));
        for (const w of batch)
            waiting.delete(w);
        try {
            const rows = await read(ports);
            for (const w of batch)
                w.answer(rows);
        }
        catch (err) {
            for (const w of batch)
                w.fail(err instanceof Error ? err : new Error(String(err)));
        }
        finally {
            reading = false;
            void next();
        }
    };
    return (ends, gone) => new Promise((done, fail) => {
        if (gone?.aborted === true) {
            fail(new Error("the connection closed"));
            return;
        }
        if (waiting.size >= MAX_WAITING) {
            fail(new Error("too many lookups are waiting"));
            return;
        }
        const settle = () => { clearTimeout(timer); gone?.removeEventListener("abort", closed); waiting.delete(entry); };
        const entry = {
            ends,
            answer: (rows) => { settle(); done(farEndIn(rows, ends) ? "own" : "other"); },
            fail: (why) => { settle(); fail(why); },
        };
        const closed = () => { entry.fail(new Error("the connection closed")); };
        const timer = setTimeout(() => { entry.fail(new Error("the lookup timed out")); }, deadlineMs);
        timer.unref();
        gone?.addEventListener("abort", closed, { once: true });
        waiting.add(entry);
        void next();
    });
}
export const callerLookup = createPeerLookup();
export const holderLookup = createPeerLookup();
export function endsOf(socket, far) {
    const { localAddress, localPort, remoteAddress, remotePort } = socket;
    if (localAddress === undefined || localPort === undefined || remoteAddress === undefined || remotePort === undefined)
        return undefined;
    return { local: endpoint(localAddress, localPort), remote: endpoint(remoteAddress, remotePort), port: far === "caller" ? localPort : remotePort };
}
//# sourceMappingURL=peer.js.map