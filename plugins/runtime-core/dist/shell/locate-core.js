import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { realPathOf } from "../core/paths.js";
import { isRefusal, refuse } from "../core/refusal.js";
export async function locateCore(options = {}) {
    let found;
    try {
        const { coreRoot } = await import("./core-root.mjs");
        found = await coreRoot();
    }
    catch (err) {
        const e = err;
        throw refuse(e.code ?? "no_core", e.detail ?? String(err), e.remedy ?? "Install runtime-core, or set RUNTIME_CORE_ROOT.", 500);
    }
    if (options.expected !== undefined) {
        const [mine, theirs] = [realPathOf(options.expected) ?? resolve(options.expected), realPathOf(found.root) ?? found.root];
        if (mine !== theirs) {
            throw refuse("two_cores", `Two copies of runtime-core are in use: this process loaded ${mine}, and the installed one is ${theirs}.`, "Restart the piece so it loads the installed core; a machine runs one.", 500);
        }
    }
    return found;
}
export const isNotInstalled = (err) => isRefusal(err) && err.code === "no_core" && err.detail === "runtime-core is not installed.";
export function ownCoreRoot() {
    return resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
}
export function ownCoreVersion() {
    return String(JSON.parse(readFileSync(resolve(ownCoreRoot(), "package.json"), "utf8")).version ?? "");
}
//# sourceMappingURL=locate-core.js.map