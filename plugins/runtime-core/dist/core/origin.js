import { refuse } from "./refusal.js";
export const LOOPBACK_NAMES = ["localhost", "127.0.0.1", "[::1]", "runtime.localhost"];
function localNames(policy) {
    const names = [...LOOPBACK_NAMES];
    if (policy.hostname !== undefined)
        names.push(policy.hostname.toLowerCase());
    return names;
}
function hostAllowed(host, policy) {
    const h = host.toLowerCase();
    if (localNames(policy).some((n) => h === `${n}:${String(policy.port)}`))
        return true;
    return (policy.publicHosts ?? []).some((p) => h === p.toLowerCase() || h === `${p.toLowerCase()}:443`);
}
function originAllowed(origin, policy) {
    const o = origin.toLowerCase();
    if (localNames(policy).some((n) => o === `http://${n}:${String(policy.port)}`))
        return true;
    return (policy.publicHosts ?? []).some((p) => o === `https://${p.toLowerCase()}`);
}
export function sentByPage(headers) {
    return headers["origin"] !== undefined;
}
export function checkDoor(method, headers, policy) {
    const host = headers["host"];
    if (typeof host !== "string" || !hostAllowed(host, policy)) {
        return refuse("host_not_allowed", `This door answers only at ${policy.where}; this request named ${typeof host === "string" && host !== "" ? host : "no host"}.`, `Open ${policy.where}; if the port was moved, set the same RUNTIME_SHELL_PORT for every piece.`, 403);
    }
    const origin = headers["origin"];
    const site = headers["sec-fetch-site"];
    if (policy.sameOriginFetch === true && typeof site === "string" && site !== "same-origin" && site !== "none") {
        return refuse("origin_not_allowed", `A ${site} request cannot reach this door.`, `Use the page at ${policy.where}.`, 403);
    }
    if (origin === undefined) {
        if (policy.missingOrigin === "always" || method === "GET" || method === "HEAD")
            return undefined;
        return refuse("origin_not_allowed", `A ${method} here must say where it came from, and this one sent no Origin.`, `Use the page at ${policy.where}.`, 403);
    }
    if (typeof origin !== "string" || !originAllowed(origin, policy)) {
        const own = typeof origin === "string" ? policy.foreign?.(origin) : undefined;
        if (own !== undefined)
            return refuse("origin_not_allowed", own[0], own[1], 403);
        return refuse("origin_not_allowed", `A page from ${typeof origin === "string" ? origin : "two origins"} cannot use this door.`, `Use the page at ${policy.where}.`, 403);
    }
    return undefined;
}
//# sourceMappingURL=origin.js.map