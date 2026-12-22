import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { confinedRealPath, isInside, realPathOf } from "../core/paths.js";
import { refuse } from "../core/refusal.js";
const TYPES = {
    ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};
export function pluginAsset(registry, rawPath) {
    const [plugin = "", ...parts] = rawPath.split("/");
    const entry = registry.live(plugin);
    if (entry === undefined)
        throw refuse("no_such_plugin", `No running piece named ${plugin} is registered.`, `Start a session with ${plugin} installed so it registers, then reload.`, 404);
    const outside = () => refuse("outside_the_bundle", `That path leaves ${plugin}'s bundle folder.`, "Ask for a file under the folder its manifest's bundle names.", 403);
    let relative;
    try {
        relative = parts.map((p) => decodeURIComponent(p)).join("/");
    }
    catch {
        throw outside();
    }
    const bundleDir = confinedRealPath(dirname(join(entry.root, entry.manifest.bundle)), entry.root);
    if (bundleDir === undefined || relative.split(/[/\\]/).includes(".."))
        throw outside();
    const real = realPathOf(join(entry.root, relative));
    if (real === undefined)
        throw refuse("not_a_file", `${plugin} has no file ${relative}.`, `Rebuild ${plugin}'s page bundle, or reinstall it.`, 404);
    if (!isInside(real, bundleDir))
        throw outside();
    const fd = openSync(real, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
        const stat = fstatSync(fd);
        if (!stat.isFile())
            throw refuse("not_a_file", `${plugin} has no file ${relative}.`, `Rebuild ${plugin}'s page bundle, or reinstall it.`, 404);
        if (stat.nlink > 1)
            throw outside();
        const type = TYPES[extname(real).toLowerCase()] ?? "application/octet-stream";
        const headers = { "content-type": type, "cache-control": "no-cache", "x-content-type-options": "nosniff" };
        if (type === "image/svg+xml")
            headers["content-security-policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
        return { body: readFileSync(fd), headers };
    }
    finally {
        closeSync(fd);
    }
}
//# sourceMappingURL=assets.js.map