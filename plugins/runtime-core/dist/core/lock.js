import { createHash, randomBytes } from "node:crypto";
import { closeSync, fstatSync, linkSync, mkdirSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";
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
function readSeen(path) {
    let fd;
    try {
        fd = openSync(path, "r");
        const { ino, mtimeNs } = fstatSync(fd, { bigint: true });
        const text = readFileSync(fd, "utf8");
        const mark = text.endsWith("\n") ? text : `${text}|${String(ino)}|${String(mtimeNs)}`;
        return { text, mark, ageMs: Date.now() - Number(mtimeNs / 1000000n) };
    }
    catch {
        return undefined;
    }
    finally {
        if (fd !== undefined)
            closeSync(fd);
    }
}
function discard(path) {
    try {
        unlinkSync(path);
    }
    catch { }
}
function discardOwn(path, stamp) {
    try {
        if (readFileSync(path, "utf8") !== stamp)
            return;
    }
    catch (err) {
        if (err.code === "ENOENT")
            return;
    }
    discard(path);
}
function createInPlace(path, stamp) {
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
function writeDraft(lockPath, stamp) {
    const file = `${lockPath}.tmp.${randomBytes(6).toString("hex")}`;
    try {
        createInPlace(file, stamp);
    }
    catch (err) {
        discard(file);
        throw err;
    }
    return { file, stamp };
}
const NO_HARD_LINKS = new Set(["EPERM", "ENOTSUP", "EOPNOTSUPP", "ENOSYS"]);
function tryCreate(path, draft) {
    try {
        linkSync(draft.file, path);
        return true;
    }
    catch (err) {
        const code = err.code ?? "";
        if (code === "EEXIST")
            return false;
        if (NO_HARD_LINKS.has(code))
            return createInPlace(path, draft.stamp);
        throw err;
    }
}
const UNSTAMPED_STALE_MS = 5_000;
function deadHolder(seen) {
    if (!seen.text.endsWith("\n"))
        return seen.ageMs > UNSTAMPED_STALE_MS;
    const pid = Number(seen.text.split(" ")[0]);
    return Number.isInteger(pid) && pid > 0 && !alive(pid);
}
function guardOfGuard(lockPath, guard, seen) {
    const dead = `${guard.slice(lockPath.length)}\n${seen.mark}`;
    return `${lockPath}.reclaim.${createHash("sha256").update(dead).digest("hex").slice(0, 12)}`;
}
function reclaim(lockPath, dead, removed) {
    const { file, seen, guard } = dead;
    const stamp = `${String(process.pid)} reclaim ${randomBytes(8).toString("hex")}\n`;
    const draft = writeDraft(lockPath, stamp);
    let guarded;
    try {
        guarded = tryCreate(guard, draft);
    }
    finally {
        discard(draft.file);
    }
    if (!guarded) {
        const other = readSeen(guard);
        if (other === undefined || !deadHolder(other))
            return false;
        return reclaim(lockPath, { file: guard, seen: other, guard: guardOfGuard(lockPath, guard, other) });
    }
    try {
        if (readSeen(file)?.mark !== seen.mark)
            return false;
        try {
            unlinkSync(file);
        }
        catch (err) {
            if (err.code === "ENOENT")
                return false;
            throw err;
        }
        removed?.();
        return true;
    }
    finally {
        discardOwn(guard, stamp);
    }
}
async function waitForFile(path, draft, options) {
    const deadline = Date.now() + (options.waitMs ?? DEFAULT_WAIT_MS);
    let last = false;
    for (;;) {
        if (tryCreate(path, draft)) {
            return {
                path,
                release: () => { discardOwn(path, draft.stamp); },
            };
        }
        const seen = readSeen(path);
        const dead = seen !== undefined && deadHolder(seen);
        const pid = Number(seen?.text.split(" ")[0]);
        const who = `${path} is held by pid ${Number.isInteger(pid) ? String(pid) : "unknown"}`;
        const held = () => (dead
            ? refuse("lock_held", `${who}, which is gone, and ${path}.reclaim is still in the way.`, `If nothing of Runtime is running, delete ${path}.reclaim.`, 409)
            : refuse("lock_held", `${who}, which is still running.`, "Wait for it to finish, or stop that process; the lock is freed when it exits.", 409));
        if (last && !dead)
            throw held();
        last = Date.now() >= deadline;
        const announce = () => {
            options.announce?.(`reclaimed ${path} from pid ${seen?.text.split(" ")[0] || "unknown"}, which is no longer running`);
        };
        if (dead && reclaim(path, { file: path, seen, guard: `${path}.reclaim` }, announce))
            continue;
        if (last)
            throw held();
        await sleep(10 + Math.floor(Math.random() * 15));
    }
}
async function takeAcrossProcesses(path, options) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const draft = writeDraft(path, `${String(process.pid)} ${randomBytes(8).toString("hex")}\n`);
    try {
        return await waitForFile(path, draft, options);
    }
    finally {
        discard(draft.file);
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