import { refuse } from "../core/refusal.js";
import { RESERVED_PATHS } from "./routes.js";
export const STALE_AFTER_MS = 3_000;
export const DROP_AFTER_MS = 8_000;
const latest = (held) => [...held.values()].reduce((a, b) => (b.at > a.at ? b : a));
const trimmed = (route) => route.replace(/\/+$/, "") || "/";
const overlaps = (a, b) => a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`) || a === "/" || b === "/";
export class Registry {
    #now;
    #held = new Map();
    #uninstalled;
    #log;
    constructor(options = {}) {
        this.#now = options.now ?? Date.now;
        this.#uninstalled = options.uninstalled ?? (() => false);
        this.#log = options.log ?? (() => undefined);
    }
    register(manifest, pid, root) {
        this.#sweep();
        if (this.#uninstalled(root))
            throw refuse("plugin_uninstalled", `${manifest.plugin}'s plugin is no longer installed.`, "Install it again, then start a new session.", 409);
        for (const route of manifest.routes.map(trimmed)) {
            if (route === "/")
                throw refuse("route_taken", `The route ${route} is Runtime's own home page.`, `Rename the route in ${manifest.plugin}'s shell-manifest.json to a path below /, such as /${manifest.plugin}.`, 409);
            const reserved = RESERVED_PATHS.find((r) => overlaps(route, r));
            if (reserved !== undefined)
                throw refuse("route_taken", `The route ${route} overlaps ${reserved}, which is Runtime's own.`, `Rename the route in ${manifest.plugin}'s shell-manifest.json.`, 409);
            for (const [other, held] of this.#held) {
                if (other === manifest.plugin)
                    continue;
                const theirs = [...held.values()].flatMap((seen) => seen.manifest.routes.map(trimmed)).find((r) => overlaps(route, r));
                if (theirs !== undefined) {
                    throw refuse("route_taken", theirs === route ? `The route ${route} is already ${other}'s.` : `The route ${route} overlaps ${theirs}, which is already ${other}'s.`, `Rename the route in ${manifest.plugin}'s shell-manifest.json; each route belongs to one piece.`, 409);
                }
            }
        }
        const held = this.#held.get(manifest.plugin) ?? new Map();
        held.set(pid, { at: this.#now(), manifest, root });
        this.#held.set(manifest.plugin, held);
        return this.#entry(manifest.plugin, held);
    }
    heartbeat(plugin, pid) {
        this.#sweep();
        const held = this.#held.get(plugin);
        const seen = held?.get(pid);
        if (seen === undefined)
            return "not_registered";
        seen.at = this.#now();
        return "live";
    }
    leave(plugin, pid) {
        const held = this.#held.get(plugin);
        if (held === undefined)
            return 0;
        if (held.delete(pid) && held.size === 0)
            this.#held.delete(plugin);
        return held.size;
    }
    list() {
        this.#sweep();
        return [...this.#held].map(([plugin, held]) => this.#entry(plugin, held));
    }
    live(plugin) {
        this.#sweep();
        const held = this.#held.get(plugin);
        return held !== undefined && this.#status(held) === "live" ? this.#entry(plugin, held) : undefined;
    }
    owner(path) {
        let best;
        for (const entry of this.list()) {
            for (const route of entry.manifest.routes.map(trimmed)) {
                if ((path === route || path.startsWith(`${route}/`)) && (best === undefined || route.length > best.route.length))
                    best = { entry, route };
            }
        }
        return best;
    }
    #status(held) {
        const last = latest(held).at;
        return this.#now() - last <= STALE_AFTER_MS ? "live" : "stale";
    }
    #entry(plugin, held) {
        const instances = [...held].map(([pid, { at }]) => Object.freeze({ pid, lastSeenAt: new Date(at).toISOString() }));
        const { manifest, root } = latest(held);
        return Object.freeze({ plugin, manifest, root, status: this.#status(held), instances: Object.freeze(instances) });
    }
    #sweep() {
        for (const [plugin, held] of this.#held) {
            for (const [pid, { at, root }] of held) {
                const removed = this.#uninstalled(root);
                if (removed)
                    this.#log(`dropped ${plugin} pid ${String(pid)}: its plugin is no longer installed`);
                if (removed || this.#now() - at > DROP_AFTER_MS)
                    held.delete(pid);
            }
            if (held.size === 0)
                this.#held.delete(plugin);
        }
    }
}
//# sourceMappingURL=registry.js.map