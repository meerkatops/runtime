import { request } from "node:http";
import { resolve } from "node:path";
import { readBody } from "../core/body.js";
import { envValue } from "../core/env.js";
import { isRefusal, refuse, RuntimeRefusal } from "../core/refusal.js";
import { ensureShell } from "./ensure-shell.js";
import { checkManifest } from "./manifest-check.js";
import { ownAgent } from "./own-agent.js";
import { shellPort } from "./port.js";
import { readShellToken } from "./token.js";
const BEAT_MS = 1_000;
const CALL_MS = 2_000;
const ANSWER_BYTES = 64 * 1024;
function post(port, path, body) {
    const token = readShellToken(port);
    if (token === undefined)
        return Promise.reject(refuse("no_shell_token", `No shell token at ~/.runtime-core for port ${String(port)}.`, "Call ensureShell() first; the shell writes the token when it starts."));
    const text = JSON.stringify(body);
    return new Promise((done, fail) => {
        const req = request({ host: "127.0.0.1", port, path, method: "POST", timeout: CALL_MS, agent: ownAgent,
            headers: { host: `localhost:${String(port)}`, authorization: `Bearer ${token}`, "content-type": "application/json", "content-length": String(Buffer.byteLength(text)) } }, (res) => {
            readBody(res, { maxBytes: ANSWER_BYTES, timeoutMs: CALL_MS }).then((answer) => {
                let json;
                try {
                    json = JSON.parse(answer.toString("utf8"));
                }
                catch {
                    fail(new Error(`Runtime answered ${path} with HTTP ${String(res.statusCode)} and no JSON.`));
                    return;
                }
                if (json["ok"] === true)
                    done(json);
                else
                    fail(new RuntimeRefusal(String(json["error"]), String(json["detail"]), String(json["remedy"]), res.statusCode ?? 500));
            }, fail);
        });
        req.on("timeout", () => { req.destroy(new Error(`Runtime did not answer ${path} within ${String(CALL_MS / 1000)} s.`)); });
        req.on("error", fail);
        req.end(text);
    });
}
export async function registerPlugin(manifest, options = {}) {
    const checked = checkManifest(options.api === undefined ? manifest : { ...manifest, api: options.api });
    const given = options.root ?? envValue("CLAUDE_PLUGIN_ROOT");
    if (given === undefined) {
        throw refuse("no_plugin_root", `${checked.plugin} named no install folder, and CLAUDE_PLUGIN_ROOT is not set.`, "Pass root to registerPlugin(), or start the piece from Claude Code, which sets CLAUDE_PLUGIN_ROOT.");
    }
    const port = options.port ?? shellPort();
    const body = { manifest: checked, pid: process.pid, root: resolve(given) };
    const id = { plugin: checked.plugin, pid: process.pid };
    await post(port, "/api/plugins/register", body);
    let failures = 0;
    let stopped = false;
    let beating = false;
    const beat = async () => {
        if (beating || stopped)
            return;
        beating = true;
        const registerUnlessStopped = () => (stopped ? Promise.resolve() : post(port, "/api/plugins/register", body).then(() => undefined));
        try {
            await post(port, "/api/plugins/heartbeat", id);
            failures = 0;
        }
        catch (err) {
            if (isRefusal(err) && err.code === "not_registered")
                await registerUnlessStopped().catch(() => undefined);
            else if ((failures += 1) >= 3) {
                failures = 0;
                await ensureShell({ port }).then(registerUnlessStopped).catch(() => undefined);
            }
        }
        finally {
            beating = false;
        }
    };
    const timer = setInterval(() => { void beat(); }, BEAT_MS);
    timer.unref();
    return {
        stop: async () => {
            stopped = true;
            clearInterval(timer);
            await post(port, "/api/plugins/leave", id).catch(() => undefined);
        },
    };
}
//# sourceMappingURL=register.js.map