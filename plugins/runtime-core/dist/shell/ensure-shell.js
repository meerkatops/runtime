import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { childEnv } from "../core/env.js";
import { withLock } from "../core/lock.js";
import { machineRuntimeCoreDir, perPortFile, realPathOf } from "../core/paths.js";
import { refuse } from "../core/refusal.js";
import { checkFault } from "./check-fault.js";
import { parseContract, PAGE_CONTRACT } from "./contract.js";
import { askHealthSocket } from "./health-socket.js";
import { probeShell } from "./health.js";
import { portHolder } from "./holder.js";
import { isNotInstalled, locateCore, ownCoreRoot, ownCoreVersion } from "./locate-core.js";
import { shellPort } from "./port.js";
const START_MS = 10_000;
const PROBE_MS = 2_000;
const HUNG_MS = 10_000;
const LOCK_WAIT_MS = 2 * HUNG_MS + 2_000 + START_MS + 10_000;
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
const unavailable = (why) => refuse("check_unavailable", `Runtime cannot check which account is at the other end of a connection on this computer, so it refuses every page and sends nothing. ${why}`, "Make sure /usr/sbin/lsof runs and that device management does not block it, then start a session again.", 503);
async function waitForHealth(port, pid) {
    let why;
    for (const until = Date.now() + START_MS; Date.now() < until; await sleep(100)) {
        const probe = await probeShell(port, PROBE_MS);
        if (probe.kind === "shell")
            return probe.health;
        why = probe.kind === "unchecked" && probe.lost !== true ? probe.why : undefined;
    }
    if (why !== undefined)
        throw unavailable(why);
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
const isNode = (binary) => binary === process.execPath || (!binary.includes(" ") && basename(binary) === "node");
function isOurShell(command) {
    const main = mainOf(ownCoreRoot());
    return command.endsWith(` ${main}`) && isNode(command.slice(0, -main.length - 1));
}
function portHeldByStranger(port, said) {
    const holder = portHolder(port);
    throw refuse("port_held", `127.0.0.1:${String(port)} is held by ${holder?.command ?? "another program"}${holder === undefined ? "" : ` (pid ${String(holder.pid)})`}; it answered ${said}. Runtime never moves ports.`, `Stop that process or free ${String(port)}. Look: lsof -nP -iTCP:${String(port)} -sTCP:LISTEN`, 409);
}
async function ownShellNotAccepting(port, probe) {
    if (probe.kind !== "stranger" || probe.unaccepted !== true)
        return false;
    const holder = portHolder(port);
    return holder !== undefined && isOurShell(holder.command) && (await checkFault()) === undefined;
}
async function refuseStranger(port, probe) {
    if (probe.kind !== "stranger" || (await ownShellNotAccepting(port, probe)))
        return;
    const holder = probe.turnedAway === true ? portHolder(port) : undefined;
    if (holder !== undefined && isOurShell(holder.command))
        throw unavailable(`Runtime (pid ${String(holder.pid)}) does not see this account's own connections.`);
    portHeldByStranger(port, probe.said);
}
async function probeUntilAnswer(port) {
    const until = Date.now() + HUNG_MS;
    for (;;) {
        const probe = await probeShell(port, PROBE_MS);
        await refuseStranger(port, probe);
        if (probe.kind === "shell" || probe.kind === "none" || Date.now() >= until)
            return probe;
        await sleep(500);
    }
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
async function aliveOnSocket(port, beat, holder) {
    if (beat.kind !== "alive" || holder?.pid !== beat.health.pid)
        return undefined;
    const behind = await behindInstalled(port, beat.health);
    return behind === undefined ? found("found", beat.health) : replace(port, behind);
}
async function replaceHung(port, holder, beat) {
    if (holder === undefined || !isOurShell(holder.command)) {
        throw refuse("port_held", `127.0.0.1:${String(port)} is held by ${holder?.command ?? "a process lsof could not name"}${holder === undefined ? "" : ` (pid ${String(holder.pid)})`}; it did not answer /health. Runtime never moves ports.`, `Stop that process or free ${String(port)}. Look: lsof -nP -iTCP:${String(port)} -sTCP:LISTEN`, 409);
    }
    if (beat.kind === "silent" || beat.kind === "refused")
        return replace(port, holder);
    throw refuse("shell_not_confirmed", `Runtime (pid ${String(holder.pid)}) did not answer on 127.0.0.1:${String(port)}, and its own socket did not show that it is stuck (${beat.kind === "unknown" ? beat.why : beat.kind}), so it was left running.`, `Try again, or stop it yourself: kill ${String(holder.pid)}, then start a session again.`, 503);
}
async function keptDropping(port, why) {
    const alive = await aliveOnSocket(port, await askHealthSocket(port, HUNG_MS), portHolder(port));
    if (alive !== undefined)
        return alive;
    throw refuse("shell_not_confirmed", `${why} Runtime could not be confirmed on its socket either, so it was left running.`, "Retry in a moment.", 503);
}
async function unanswered(port, looksFree) {
    const beat = await askHealthSocket(port, HUNG_MS);
    const holder = portHolder(port);
    const alive = await aliveOnSocket(port, beat, holder);
    if (alive !== undefined)
        return alive;
    await refuseOlderCore();
    return looksFree ? found("started", await waitForHealth(port, launch(port))) : replaceHung(port, holder, beat);
}
export async function ensureShell(options = {}) {
    const port = options.port ?? shellPort();
    const first = await probeShell(port, PROBE_MS);
    if (first.kind === "shell" && (await behindInstalled(port, first.health)) === undefined)
        return found("found", first.health);
    await refuseStranger(port, first);
    return withLock(perPortFile("shell", port, ".lock"), async () => {
        const again = await probeUntilAnswer(port);
        if (again.kind === "shell") {
            const behind = await behindInstalled(port, again.health);
            return behind === undefined ? found(first.kind === "none" ? "waited" : "found", again.health) : replace(port, behind);
        }
        if (again.kind === "unchecked") {
            if (again.lost !== true)
                throw unavailable(again.why);
            return keptDropping(port, again.why);
        }
        return unanswered(port, again.kind === "none");
    }, { waitMs: LOCK_WAIT_MS });
}
//# sourceMappingURL=ensure-shell.js.map