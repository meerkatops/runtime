import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readFileNoFollow, writeWhole } from "../core/file-write.js";
import { withLock } from "../core/lock.js";
const PREVIEW_FILES = ["prerender-manifest.json", join("server", "preview-props.json")];
const PREVIEW_KEYS = ["previewModeId", "previewModeSigningKey", "previewModeEncryptionKey"];
const KEY_NAMES = [...PREVIEW_KEYS, "encryptionKey"];
const MANIFEST = /server-reference-manifest\.(json|js)$/;
const JS_PREFIX = "self.__RSC_SERVER_MANIFEST=";
const LOCK_WAIT_MS = 30_000;
const nonEmpty = (v) => typeof v === "string" && v !== "";
function jsonManifest(file, names, keys) {
    return {
        file, names, keys,
        read: () => { const t = readFileNoFollow(file); return t === undefined ? undefined : JSON.parse(t); },
        write: (json) => { writeWhole(file, `${JSON.stringify(json)}\n`); },
    };
}
function jsManifest(file) {
    return {
        file, names: ["encryptionKey"], keys: (j) => j,
        read: () => { const t = readFileNoFollow(file); return t === undefined ? undefined : JSON.parse(JSON.parse(t.slice(JS_PREFIX.length))); },
        write: (json) => { writeWhole(file, `${JS_PREFIX}${JSON.stringify(JSON.stringify(json, null, 2))}`); },
    };
}
function manifestsOf(next) {
    const previewIn = (j) => (typeof j["preview"] === "object" && j["preview"] !== null ? j["preview"] : j);
    const found = PREVIEW_FILES.map((f) => jsonManifest(join(next, f), PREVIEW_KEYS, previewIn));
    const server = join(next, "server");
    for (const f of readdirSync(server, { recursive: true, encoding: "utf8" }).filter((x) => MANIFEST.test(x))) {
        found.push(f.endsWith(".js") ? jsManifest(join(server, f)) : jsonManifest(join(server, f), ["encryptionKey"], (j) => j));
    }
    return found;
}
function generated(name) {
    return name === "previewModeId" ? randomBytes(16).toString("hex") : randomBytes(32).toString("base64");
}
function recordOf(path, manifests) {
    try {
        const text = readFileNoFollow(path);
        const have = text === undefined ? {} : JSON.parse(text);
        if (KEY_NAMES.every((n) => nonEmpty(have[n])))
            return have;
    }
    catch { }
    const keys = {};
    for (const name of KEY_NAMES) {
        const held = manifests.map((m) => m.read()).map((j, i) => (j === undefined ? undefined : manifests[i]?.keys(j)[name])).find(nonEmpty);
        keys[name] = held ?? generated(name);
    }
    writeWhole(path, `${JSON.stringify(keys)}\n`);
    return keys;
}
function repair(manifests, keys) {
    for (const m of manifests) {
        const json = m.read();
        if (json === undefined)
            continue;
        const target = m.keys(json);
        const stale = m.names.filter((n) => target[n] !== keys[n]);
        if (stale.length === 0)
            continue;
        for (const n of stale)
            target[n] = keys[n];
        m.write(json);
    }
}
export async function ensureBuildKeys(nextDir) {
    const next = join(nextDir, ".next");
    await withLock(join(next, "keys.lock"), () => {
        const manifests = manifestsOf(next);
        repair(manifests, recordOf(join(next, "keys.json"), manifests));
        return Promise.resolve();
    }, { waitMs: LOCK_WAIT_MS });
}
//# sourceMappingURL=build-keys.js.map