import { connect, createServer } from "node:net";
import { callerLookup, endsOf } from "./peer.js";
const LIMIT_MS = 12_000;
export function checkFault(lookup = callerLookup) {
    return new Promise((done) => {
        let client;
        let accepted;
        const listener = createServer();
        const finish = (fault) => {
            clearTimeout(limit);
            client?.destroy();
            accepted?.destroy();
            listener.close();
            done(fault);
        };
        const limit = setTimeout(() => { finish("the check did not finish"); }, LIMIT_MS);
        limit.unref();
        listener.unref();
        listener.on("error", (err) => { finish(err.message); });
        listener.once("connection", (socket) => {
            accepted = socket;
            const ends = endsOf(socket, "caller");
            if (ends === undefined) {
                finish("the connection closed");
                return;
            }
            void lookup(ends).then((verdict) => { finish(verdict === "own" ? undefined : "it does not see this account's own connection"); }, (err) => { finish(err instanceof Error ? err.message : String(err)); });
        });
        listener.listen(0, "127.0.0.1", () => {
            client = connect(listener.address().port, "127.0.0.1").on("error", (err) => { finish(err.message); }).unref();
        });
    });
}
//# sourceMappingURL=check-fault.js.map