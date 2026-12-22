import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { childEnv } from "../core/env.js";
import { withLock } from "../core/lock.js";
import { machineRuntimeCoreDir, perPortFile, realPathOf } from "../core/paths.js";
import { refuse } from "../core/refusal.js";
import { parseContract, PAGE_CONTRACT } from "./contract.js";
import { probeShell } from "./health.js";
import { portHolder } from "./holder.js";
import { isNotInstalled, locateCore, ownCoreRoot, ownCoreVersion } from "./locate-core.js";
import { shellPort } from "./port.js";
const START_MS = 10_000;
const PROBE_MS = 2_000;
const HUNG_MS = 10_000;
const LOCK_WAIT_MS = HUNG_MS + 2_000 + START_MS + 5_000;
const mainOf = (root) => join(root, "dist", "shell", "main.js");
function versionOf(version) {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
    return m === null ? undefined : [Number(m[1]), Number(m[2]), Number(m[3])];
}
function newer(a, b) {
    const i = a.findIndex((n, k) => n !== b[k]);
    return i !== -1 && (a[i] ?? 0) > (b[i] ?? 0);
}
async function refuseOlderCore() {
    const own = ownCoreVersion();
    const installed = await locateCore().catch((err) => { if (isNotInstalled(err))
        return undefined; throw err; });
    if (installed === undefined)
        return;
    const [theirs, mine] = [versionOf(installed.version), versionOf(own)];
    if (theirs === undefined || mine === undefined) {
        throw refuse("core_version_unknown", theirs === undefined
            ? `The package.json of the installed core at ${installed.root} names no version, so this process cannot tell whether its own ${own} is older.`
            : `The package.json of this process's own core at ${ownCoreRoot()} names no version, so it cannot tell whether it is older than the installed ${installed.version}.`, theirs === undefined ? "Reinstall runtime-core with /plugin install runtime-core, then start the piece again."
            : "Restart the piece so it loads the installed core, or fix the version in its own core's package.json.", 409);
    }
    if (newer(theirs, mine)) {
        throw refuse("older_core_here", `This process runs runtime-core ${own} from ${ownCoreRoot()}, and the installed core is ${installed.version}, so it will not start Runtime.`, "Restart this piece so it loads the installed core.", 409);
    }
}
function found(action, health) {
    if (parseContract(health.contractVersion)?.major !== parseContract(PAGE_CONTRACT)?.major) {
        throw refuse("old_agreement_in_use", `Runtime here (pid ${String(health.pid)}) speaks page agreement ${health.contractVersion}, and the installed core speaks ${PAGE_CONTRACT}.`, `Update the pieces that still use it with /plugin update, then restart Runtime with kill ${String(health.pid)} so the next piece start opens it again.`, 409);
    }
    return { action, shellPid: health.pid, core: health.core, contractVersion: health.contractVersion };
}
async function waitForHealth(port, pid) {
    for (const until = Date.now() + START_MS; Date.now() < until; await sleep(100)) {
        const probe = await probeShell(port, PROBE_MS);
        if (probe.kind === "shell")
            return probe.health;
    }
    throw refuse("shell_not_started", pid === undefined ? "Another piece is starting Runtime, and it did not answer /health within 10 s." : `Runtime (pid ${String(pid)}) did not answer /health within 10 s of starting.`, `Look at ${perPortFile("shell", port, ".log")} for why, then start the piece again.`, 503);
}
function launch(port) {
    mkdirSync(machineRuntimeCoreDir(), { recursive: true, mode: 0o700 });
    const log = openSync(perPortFile("shell", port, ".log"), "a", 0o600);
    try {
        const stdio = ["ignore", log, log];
        const env = { ...childEnv({ RUNTIME_SHELL_PORT: String(port), NODE_OPTIONS: "--enable-source-maps" }), NODE_ENV: "production" };
        const child = spawn(process.execPath, [mainOf(ownCoreRoot())], { cwd: ownCoreRoot(), detached: true, stdio, env });
        child.unref();
        return child.pid;
    }
    finally {
        closeSync(log);
    }
}
async function probeUntilAnswer(port) {
    const until = Date.now() + HUNG_MS;
    for (;;) {
        const probe = await probeShell(port, PROBE_MS);
        if (probe.kind !== "silent" || Date.now() >= until)
            return probe;
        await sleep(500);
    }
}
function portHeldByStranger(port, said) {
    const holder = portHolder(port);
    throw refuse("port_held", `127.0.0.1:${String(port)} is held by ${holder?.command ?? "another program"}${holder === undefined ? "" : ` (pid ${String(holder.pid)})`}; it answered ${said}. Runtime never moves ports.`, `Stop that process or free ${String(port)}. Look: lsof -nP -iTCP:${String(port)} -sTCP:LISTEN`, 409);
}
const isNode = (binary) => binary === process.execPath || (!binary.includes(" ") && basename(binary) === "node");
function isOurShell(command) {
    const main = mainOf(ownCoreRoot());
    return command.endsWith(` ${main}`) && isNode(command.slice(0, -main.length - 1));
}
function coreShellRoot(command) {
    const m = /^(\S+) (.+)\/dist\/shell\/main\.js$/.exec(command);
    if (m === null || !isNode(m[1]))
        return undefined;
    try {
        return JSON.parse(readFileSync(join(m[2], "package.json"), "utf8")).name === "@meerkatops/runtime-core" ? m[2] : undefined;
    }
    catch (err) {
        return err.code === "ENOENT" ? m[2] : undefined;
    }
}
const samePath = (a, b) => (realPathOf(a) ?? a) === (realPathOf(b) ?? b);
export function replacesShell(running, mine, root, own, fromRecord) {
    const [r, m] = [versionOf(running), versionOf(mine)];
    if (r === undefined || m === undefined)
        return false;
    if (samePath(root, own))
        return newer(m, r);
    return !newer(r, m) || (fromRecord && samePath(dirname(root), dirname(own)));
}
async function behindInstalled(port, health) {
    if (parseContract(health.contractVersion)?.major !== parseContract(PAGE_CONTRACT)?.major)
        return undefined;
    const installed = await locateCore().catch(() => undefined);
    if (installed === undefined || !samePath(installed.root, ownCoreRoot()))
        return undefined;
    const holder = portHolder(port);
    const root = holder === undefined || holder.pid !== health.pid ? undefined : coreShellRoot(holder.command);
    return root !== undefined && replacesShell(health.core, ownCoreVersion(), root, ownCoreRoot(), installed.from === "installed_plugins.json") ? holder : undefined;
}
async function replace(port, holder) {
    try {
        process.kill(holder.pid, "SIGTERM");
    }
    catch (err) {
        throw refuse("port_held", `Runtime on 127.0.0.1:${String(port)} (pid ${String(holder.pid)}) could not be stopped: ${err.code ?? String(err)}.`, `Stop it yourself: kill ${String(holder.pid)}, then start the piece again.`, 409);
    }
    await sleep(2_000);
    try {
        process.kill(holder.pid, "SIGKILL");
    }
    catch { }
    return found("replaced", await waitForHealth(port, launch(port)));
}
async function replaceHung(port) {
    const holder = portHolder(port);
    if (holder === undefined || !isOurShell(holder.command)) {
        throw refuse("port_held", `127.0.0.1:${String(port)} is held by ${holder?.command ?? "a process lsof could not name"}${holder === undefined ? "" : ` (pid ${String(holder.pid)})`}; it did not answer /health. Runtime never moves ports.`, `Stop that process or free ${String(port)}. Look: lsof -nP -iTCP:${String(port)} -sTCP:LISTEN`, 409);
    }
    return replace(port, holder);
}
export async function ensureShell(options = {}) {
    const port = options.port ?? shellPort();
    const first = await probeShell(port, PROBE_MS);
    if (first.kind === "shell" && (await behindInstalled(port, first.health)) === undefined)
        return found("found", first.health);
    if (first.kind === "stranger")
        portHeldByStranger(port, first.said);
    return withLock(perPortFile("shell", port, ".lock"), async () => {
        const again = await probeUntilAnswer(port);
        if (again.kind === "shell") {
            const behind = await behindInstalled(port, again.health);
            return behind === undefined ? found(first.kind === "none" ? "waited" : "found", again.health) : replace(port, behind);
        }
        if (again.kind === "stranger")
            portHeldByStranger(port, again.said);
        await refuseOlderCore();
        if (again.kind === "silent")
            return replaceHung(port);
        return found("started", await waitForHealth(port, launch(port)));
    }, { waitMs: LOCK_WAIT_MS });
}
//# sourceMappingURL=ensure-shell.js.map