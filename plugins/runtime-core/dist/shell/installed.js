import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
function recorded(file) {
    try {
        const record = JSON.parse(readFileSync(file, "utf8"));
        const plugins = record?.plugins;
        return typeof plugins === "object" && plugins !== null ? plugins : undefined;
    }
    catch {
        return undefined;
    }
}
export function isUninstalled(root) {
    const plugin = dirname(root);
    const marketplace = dirname(plugin);
    const cache = dirname(marketplace);
    const plugins = basename(cache) === "cache" ? recorded(join(dirname(cache), "installed_plugins.json")) : undefined;
    if (plugins === undefined)
        return !existsSync(root);
    const installs = plugins[`${basename(plugin)}@${basename(marketplace)}`];
    return !Array.isArray(installs) || installs.length === 0;
}
//# sourceMappingURL=installed.js.map