import { createServer } from "node:http";
import { refusalBody, refuse } from "../core/refusal.js";
import { sendJson } from "./answer.js";
import { endsOf } from "./peer.js";
export const MAX_REFUSED = 32;
const REFUSED_MS = 5_000;
const LOG_EVERY_MS = 60_000;
const REFUSALS = {
    other: refuse("not_your_console", "This console belongs to another account on this Mac.", "To run your own, set RUNTIME_SHELL_PORT to another port.", 403),
    unchecked: refuse("caller_not_checked", "Runtime could not check which account this connection comes from, so it did not answer it.", "Retry; if it stays, look at ~/.runtime-core/shell.log.", 503),
};
function answerRefused(req, res, refusal) {
    res.shouldKeepAlive = false;
    if (req.headers.accept?.includes("text/html") !== true) {
        sendJson(res, refusal.status, refusalBody(refusal));
        return;
    }
    res.writeHead(refusal.status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" });
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Runtime</title><p>${refusal.detail}</p><p>${refusal.remedy}</p></html>`);
}
function refusalLog(log) {
    const seen = new Map();
    return (verdict, why) => {
        const last = seen.get(verdict) ?? { at: -Infinity, quiet: 0 };
        if (Date.now() - last.at < LOG_EVERY_MS) {
            seen.set(verdict, { at: last.at, quiet: last.quiet + 1 });
            return;
        }
        seen.set(verdict, { at: Date.now(), quiet: 0 });
        log(`caller_refused code=${REFUSALS[verdict].code} unlogged=${String(last.quiet)}${why}`);
    };
}
export function gateConnections(server, lookup, log) {
    const serve = server.listeners("connection");
    server.removeAllListeners("connection");
    const unadmitted = new Set();
    const verdicts = new WeakMap();
    const note = refusalLog(log);
    const refuser = createServer((req, res) => { answerRefused(req, res, verdicts.get(req.socket)); });
    refuser.on("upgrade", (_req, socket) => { socket.destroy(); });
    let refused = 0;
    const turnAway = (socket, verdict, why = "") => {
        note(verdict, why);
        if (refused >= MAX_REFUSED) {
            socket.destroy();
            return;
        }
        refused += 1;
        const cut = setTimeout(() => { socket.destroy(); }, REFUSED_MS);
        socket.once("close", () => { clearTimeout(cut); refused -= 1; });
        verdicts.set(socket, REFUSALS[verdict]);
        refuser.emit("connection", socket);
    };
    server.on("connection", (socket) => {
        socket.pause();
        socket.on("error", () => { socket.destroy(); });
        unadmitted.add(socket);
        const gone = new AbortController();
        socket.once("close", () => { unadmitted.delete(socket); gone.abort(); });
        const ends = endsOf(socket, "caller");
        if (ends === undefined) {
            socket.destroy();
            return;
        }
        const answered = (answer) => { if (!socket.destroyed) {
            answer();
            socket.resume();
        } };
        void lookup(ends, gone.signal).then((verdict) => {
            answered(() => {
                if (verdict !== "own") {
                    turnAway(socket, verdict);
                    return;
                }
                unadmitted.delete(socket);
                for (const listener of serve)
                    listener.call(server, socket);
            });
        }, (err) => {
            answered(() => { turnAway(socket, "unchecked", ` cause=${JSON.stringify(err instanceof Error ? err.message : String(err))}`); });
        });
    });
    return { close: () => { for (const socket of unadmitted)
            socket.destroy(); } };
}
//# sourceMappingURL=gate.js.map