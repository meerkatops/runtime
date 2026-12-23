import { randomBytes } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync, writeSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { refuse } from "./refusal.js";
const DEFAULT_WAIT_MS = 10_000;
const MAX_WAIT_MS = 2_147_483_647;
const inProcess = new Map();
function alive(pid) {
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (err) {
        return err.code === "EPERM";
    }
}
function readHolder(path) {
    try {
        return readFileSync(path, "utf8");
    }
    catch {
        return undefined;
    }
}
function tryCreate(path, stamp) {
    let fd;
    try {
        fd = openSync(path, "wx", 0o600);
    }
    catch (err) {
        if (err.code === "EEXIST")
            return false;
        throw err;
    }
    try {
        writeSync(fd, stamp);
    }
    finally {
        closeSync(fd);
    }
    return true;
}
const UNSTAMPED_STALE_MS = 5_000;
function ageMs(path) {
    try {
        return Date.now() - statSync(path).mtimeMs;
    }
    catch {
        return 0;
    }
}
function deadHolder(path, seen) {
    if (!seen.endsWith("\n"))
        return ageMs(path) > UNSTAMPED_STALE_MS;
    const pid = Number(seen.split(" ")[0]);
    return Number.isInteger(pid) && pid > 0 && !alive(pid);
}
function reclaim(path, seen, announce) {
    const guard = `${path}.reclaim`;
    if (!tryCreate(guard, `${String(process.pid)} reclaim ${randomBytes(8).toString("hex")}\n`)) {
        const other = readHolder(guard);
        if (other === undefined || !deadHolder(guard, other) || readHolder(guard) !== other)
            return false;
        try {
            unlinkSync(guard);
        }
        catch {
            return false;
        }
        return true;
    }
    try {
        if (readHolder(path) !== seen)
            return false;
        unlinkSync(path);
        announce?.(`reclaimed ${path} from pid ${seen.split(" ")[0] || "unknown"}, which is no longer running`);
        return true;
    }
    finally {
        try {
            unlinkSync(guard);
        }
        catch { }
    }
}
async function takeAcrossProcesses(path, options) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const stamp = `${String(process.pid)} ${randomBytes(8).toString("hex")}\n`;
    const deadline = Date.now() + (options.waitMs ?? DEFAULT_WAIT_MS);
    let last = false;
    for (;;) {
        if (tryCreate(path, stamp)) {
            return {
                path,
                release: () => {
                    if (readHolder(path) === stamp)
                        try {
                            unlinkSync(path);
                        }
                        catch { }
                },
            };
        }
        const seen = readHolder(path);
        const dead = seen !== undefined && deadHolder(path, seen);
        const pid = Number(seen?.split(" ")[0]);
        const who = `${path} is held by pid ${Number.isInteger(pid) ? String(pid) : "unknown"}`;
        const held = () => (dead
            ? refuse("lock_held", `${who}, which is gone, and ${path}.reclaim is still in the way.`, `If nothing of Runtime is running, delete ${path}.reclaim.`, 409)
            : refuse("lock_held", `${who}, which is still running.`, "Wait for it to finish, or stop that process; the lock is freed when it exits.", 409));
        if (last)
            throw held();
        last = Date.now() >= deadline;
        if (dead && reclaim(path, seen, options.announce))
            continue;
        if (last)
            throw held();
        await sleep(10 + Math.floor(Math.random() * 15));
    }
}
function waitTurn(turn, ms, path) {
    return new Promise((done, fail) => {
        const timer = setTimeout(() => {
            fail(refuse("lock_held", `${path} is held by this process (pid ${String(process.pid)}).`, "Wait for it to finish; the lock is freed when the holder's work ends.", 409));
        }, ms);
        void turn.then(() => { clearTimeout(timer); done(); });
    });
}
export async function takeLock(where, options = {}) {
    const path = resolve(where);
    const before = inProcess.get(path) ?? Promise.resolve();
    let done;
    const mine = new Promise((r) => { done = r; });
    const queued = before.then(() => mine);
    inProcess.set(path, queued);
    const cleanup = () => {
        done();
        if (inProcess.get(path) === queued)
            inProcess.delete(path);
    };
    try {
        const waitMs = options.waitMs ?? DEFAULT_WAIT_MS;
        if (!Number.isInteger(waitMs) || waitMs < 0 || waitMs > MAX_WAIT_MS) {
            throw refuse("bad_lock_wait", `${String(waitMs)} ms is not a wait for ${path}.`, `Pass a whole number of milliseconds from 0 to ${String(MAX_WAIT_MS)}.`);
        }
        const started = Date.now();
        await waitTurn(before, waitMs, path);
        const held = await takeAcrossProcesses(path, { ...options, waitMs: Math.max(0, waitMs - (Date.now() - started)) });
        return { path, release: () => { held.release(); cleanup(); } };
    }
    catch (err) {
        cleanup();
        throw err;
    }
}
export async function withLock(path, work, options) {
    const held = await takeLock(path, options);
    try {
        return await work();
    }
    finally {
        held.release();
    }
}
//# sourceMappingURL=lock.js.map