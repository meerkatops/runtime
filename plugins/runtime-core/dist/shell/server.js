import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { checkDoor } from "../core/origin.js";
import { refuse } from "../core/refusal.js";
import { sendRefusal } from "./answer.js";
import { ensureBuildKeys } from "./build-keys.js";
import { shellDoors } from "./doors.js";
import { forward } from "./forward.js";
import { setLiveShell } from "./live.js";
import { ownCoreRoot, ownCoreVersion } from "./locate-core.js";
import { Registry } from "./registry.js";
import { forgetShellToken, writeShellToken } from "./token.js";
export function coreNextDir() {
    const root = ownCoreRoot();
    return existsSync(join(root, ".next", "BUILD_ID")) ? root : join(root, ".next", "standalone");
}
async function preparePages(nextDir, port) {
    if (!existsSync(join(nextDir, ".next", "BUILD_ID")))
        return undefined;
    await ensureBuildKeys(nextDir);
    const conf = JSON.parse(readFileSync(join(nextDir, ".next", "required-server-files.json"), "utf8")).config;
    const next = (await import("next")).default;
    const app = next({ dev: false, dir: nextDir, conf, hostname: "localhost", port, customServer: true });
    await app.prepare();
    return app;
}
export function mapRefused(req) {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    if (!path.endsWith(".map"))
        return false;
    const from = req.socket.remoteAddress ?? "";
    return !(from === "127.0.0.1" || from === "::1" || from === "::ffff:127.0.0.1");
}
export async function startShellServer(options) {
    const { port, log } = options;
    const registry = new Registry();
    const core = ownCoreVersion();
    const startedAt = new Date().toISOString();
    let token = "";
    let pages = { state: "starting" };
    const deps = { registry, port, token: () => token, startedAt, core, ...(options.firstByteMs === undefined ? {} : { firstByteMs: options.firstByteMs }) };
    const server = createServer((req, res) => {
        void (async () => {
            const host = checkDoor(req.method ?? "GET", req.headers, { port, missingOrigin: "always", where: `http://localhost:${String(port)}` });
            if (host?.code === "host_not_allowed") {
                sendRefusal(res, host);
                return;
            }
            if (!URL.canParse(req.url ?? "/", "http://x")) {
                sendRefusal(res, refuse("bad_url", "This request's path is not a URL.", "Open a page from the navigation.", 400));
                return;
            }
            if (mapRefused(req)) {
                sendRefusal(res, refuse("not_found", "No such file.", "Open a page from the navigation.", 404));
                return;
            }
            if (await shellDoors(req, res, deps))
                return;
            if (await forward(req, res, deps))
                return;
            if (pages.state === "starting") {
                sendRefusal(res, refuse("shell_starting", "Runtime is still starting.", "Retry in a second.", 503));
                return;
            }
            if (pages.state === "none") {
                sendRefusal(res, refuse("pages_not_built", "This copy of runtime-core carries no built pages.", "Run npm run build -- --next in runtime-core, or install the released plugin.", 503));
                return;
            }
            await pages.handle(req, res);
        })().catch((err) => {
            log(`shell_failed ${req.method ?? ""} ${req.url ?? ""}: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
            const path = URL.canParse(req.url ?? "/", "http://x") ? new URL(req.url ?? "/", "http://x").pathname : "that request";
            sendRefusal(res, refuse("shell_failed", `Runtime could not answer ${path}.`, "Look at ~/.runtime-core/shell.log for why, then retry.", 500));
        });
    });
    await new Promise((done, fail) => {
        server.once("error", fail);
        server.listen(port, "127.0.0.1", () => { server.off("error", fail); done(); });
    });
    token = writeShellToken(port);
    setLiveShell({ registry, port, core, pid: process.pid, token: () => token });
    log(`runtime shell ${core} listening on 127.0.0.1:${String(port)}, pid ${String(process.pid)}`);
    try {
        const app = await preparePages(options.nextDir, port);
        pages = app === undefined ? { state: "none" } : { state: "ready", app, handle: app.getRequestHandler() };
    }
    catch (err) {
        server.close();
        setLiveShell(undefined);
        forgetShellToken(port, token);
        throw err;
    }
    return {
        port,
        close: async () => {
            setLiveShell(undefined);
            forgetShellToken(port, token);
            server.closeAllConnections();
            await new Promise((done) => { server.close(() => { done(); }); });
            if (pages.state === "ready")
                await pages.app.close?.();
        },
    };
}
//# sourceMappingURL=server.js.map