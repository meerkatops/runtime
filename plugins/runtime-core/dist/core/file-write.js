import { randomBytes } from "node:crypto";
import { closeSync, constants, fchmodSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { withLock } from "./lock.js";
import { refuse } from "./refusal.js";
const linkRefusal = (path) => refuse("file_is_a_link", `${path} is a link, and Runtime never reads or writes a file through one.`, `Remove the link at ${path}; Runtime writes the file there itself.`, 500);
export function readFileNoFollow(path) {
    let fd;
    try {
        fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    }
    catch (err) {
        const code = err.code;
        if (code === "ENOENT")
            return undefined;
        if (code === "ELOOP")
            throw linkRefusal(path);
        throw err;
    }
    try {
        return readFileSync(fd, "utf8");
    }
    finally {
        closeSync(fd);
    }
}
export function readJsonObject(path) {
    const text = readFileNoFollow(path);
    if (text === undefined)
        return {};
    try {
        const value = JSON.parse(text);
        return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
    }
    catch {
        return {};
    }
}
function isLink(path) {
    try {
        return lstatSync(path).isSymbolicLink();
    }
    catch {
        return false;
    }
}
export function writeWhole(path, data, options = {}) {
    if (isLink(path))
        throw linkRefusal(path);
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const temp = join(dirname(path), `.${basename(path)}.${String(process.pid)}.${randomBytes(6).toString("hex")}.tmp`);
    const fd = openSync(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, options.mode ?? 0o600);
    try {
        try {
            fchmodSync(fd, options.mode ?? 0o600);
            writeFileSync(fd, data);
            fsyncSync(fd);
        }
        finally {
            closeSync(fd);
        }
        renameSync(temp, path);
    }
    catch (err) {
        try {
            unlinkSync(temp);
        }
        catch { }
        throw err;
    }
}
export function removeFile(path) {
    try {
        unlinkSync(path);
    }
    catch (err) {
        if (err.code !== "ENOENT")
            throw err;
    }
}
function currentArray(path) {
    const text = readFileNoFollow(path);
    if (text === undefined || text.trim() === "")
        return [];
    try {
        const value = JSON.parse(text);
        if (Array.isArray(value))
            return value;
    }
    catch { }
    throw refuse("file_not_json", `${path} is not a JSON array, so Runtime will not rewrite it and lose what it holds.`, `Fix ${path} so it is one JSON array, or move it aside.`, 500);
}
export async function updateJsonArray(path, update, options = {}) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    return withLock(`${path}.lock`, async () => {
        const next = update(currentArray(path));
        writeWhole(path, `${JSON.stringify(next, null, 2)}\n`, options);
        return next;
    });
}
function currentObject(path) {
    const text = readFileNoFollow(path);
    if (text === undefined || text.trim() === "")
        return {};
    try {
        const value = JSON.parse(text);
        if (typeof value === "object" && value !== null && !Array.isArray(value))
            return value;
    }
    catch { }
    throw refuse("file_not_json", `${path} is not a JSON object, so Runtime will not rewrite it and lose what it holds.`, `Fix ${path} so it is one JSON object, or move it aside.`, 500);
}
export async function updateJsonObject(path, update, options = {}) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    return withLock(`${path}.lock`, async () => {
        const next = update(currentObject(path));
        writeWhole(path, `${JSON.stringify(next, null, 2)}\n`, options);
        return next;
    });
}
//# sourceMappingURL=file-write.js.map