import { realpathSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { DEFAULT_SHELL_PORT } from "./env.js";
let accountHomeOverride;
export function accountHome() {
    return accountHomeOverride ?? userInfo().homedir;
}
export function accountName() {
    try {
        return userInfo().username;
    }
    catch (err) {
        if (err instanceof Error && "syscall" in err)
            return undefined;
        throw err;
    }
}
export function setAccountHomeForTests(dir) {
    accountHomeOverride = dir;
}
export function accountRuntimeCoreDir() {
    return join(accountHome(), ".runtime-core");
}
export function machineRuntimeCoreDir() {
    return join(homedir(), ".runtime-core");
}
export function perPortFile(base, port, ext = "") {
    return join(machineRuntimeCoreDir(), port === DEFAULT_SHELL_PORT ? `${base}${ext}` : `${base}-${String(port)}${ext}`);
}
export function realPathOf(path) {
    try {
        return realpathSync(path);
    }
    catch {
        return undefined;
    }
}
export function isInside(child, root) {
    const rel = relative(resolve(root), resolve(child));
    return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}
export function confinedRealPath(child, root) {
    const realChild = realPathOf(child);
    const realRoot = realPathOf(root);
    return realChild !== undefined && realRoot !== undefined && isInside(realChild, realRoot) ? realChild : undefined;
}
export function isInsideRealPath(child, root) {
    return confinedRealPath(child, root) !== undefined;
}
//# sourceMappingURL=paths.js.map