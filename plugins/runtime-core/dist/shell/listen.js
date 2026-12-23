import { createServer } from "node:net";
function bind(server, port, host) {
    return new Promise((done, fail) => {
        server.once("error", fail);
        server.listen(port, host, () => { server.off("error", fail); done(); });
    });
}
export async function listenLoopback(server, port, log) {
    await bind(server, port, "127.0.0.1");
    const six = createServer({ allowHalfOpen: true, noDelay: true }, (socket) => { server.emit("connection", socket); });
    try {
        await bind(six, port, "::1");
    }
    catch (err) {
        const code = err.code;
        if (code !== "EADDRNOTAVAIL" && code !== "EAFNOSUPPORT") {
            log(`listen_failed [::1]:${String(port)} code=${code ?? "unknown"}`);
            server.close();
            throw err;
        }
        log(`no ::1 here (${code}); listening on 127.0.0.1 only`);
    }
    return async () => {
        server.closeAllConnections();
        const closed = [server, six].filter((s) => s.listening).map((s) => new Promise((done) => { s.close(() => { done(); }); }));
        await Promise.all(closed);
    };
}
//# sourceMappingURL=listen.js.map