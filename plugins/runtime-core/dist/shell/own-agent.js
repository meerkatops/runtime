import { Agent } from "node:http";
import { connect } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { refuse } from "../core/refusal.js";
import { endsOf, holderLookup } from "./peer.js";
const SEEN_MS = 2_000;
const PAUSE_MS = 100;
const notOurs = (where) => refuse("not_your_process", `${where} is not held by a process of this account, so nothing was sent to it.`, "Set RUNTIME_SHELL_PORT to another port, or restart the piece that uses this one.", 502);
const unchecked = (where, why) => refuse("process_not_checked", `Runtime could not check which account holds ${where} (${why instanceof Error ? why.message : String(why)}), so nothing was sent to it.`, "Retry; if it stays, check that /usr/sbin/lsof runs.", 502);
async function seen(lookup, ends, gone) {
    const until = Date.now() + SEEN_MS;
    for (let looks = 1;; looks += 1) {
        const verdict = await lookup(ends, gone);
        if (verdict === "own" || (looks >= 2 && Date.now() >= until))
            return verdict;
        await sleep(PAUSE_MS, undefined, { signal: gone });
    }
}
const lost = (where) => refuse("connection_lost", `${where} closed the connection before it could be checked, so nothing was sent to it.`, "Retry.", 502);
export class OwnAgent extends Agent {
    #lookup;
    constructor(lookup = holderLookup) {
        super({ keepAlive: true });
        this.#lookup = lookup;
    }
    createConnection(options, oncreate) {
        const host = options.host ?? "localhost";
        const socket = connect({ host, port: Number(options.port) });
        let settled = false;
        const settle = (err) => {
            if (settled)
                return;
            settled = true;
            socket.setTimeout(0);
            if (err !== null)
                socket.destroy();
            oncreate?.(err, socket);
        };
        socket.on("error", (err) => { settle(err); });
        if (options.timeout !== undefined)
            socket.setTimeout(options.timeout, () => { settle(Object.assign(new Error("connect timed out"), { code: "ETIMEDOUT" })); });
        socket.once("connect", () => {
            socket.setTimeout(0);
            const where = `${host}:${String(options.port)}`;
            const ends = endsOf(socket, "holder");
            if (ends === undefined) {
                settle(lost(where));
                return;
            }
            const gone = new AbortController();
            socket.once("close", () => { gone.abort(); });
            void seen(this.#lookup, ends, gone.signal).then((verdict) => { settle(verdict === "own" ? null : notOurs(where)); }, (err) => { settle(gone.signal.aborted ? lost(where) : unchecked(where, err)); });
        });
        return undefined;
    }
}
export const ownAgent = new OwnAgent();
//# sourceMappingURL=own-agent.js.map