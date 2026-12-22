export { SHARED_GLOBAL, SHARED_MODULES } from "../page-bundle/index.js";
export const PAGE_CONTRACT = "1.6";
export const PAGE_PROPS = ["slug", "workspaceId", "apiBase", "workspace", "projects", "picks"];
export function parseContract(version) {
    if (typeof version !== "string")
        return undefined;
    const m = /^(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
    return m === null ? undefined : { major: Number(m[1]), minor: Number(m[2]) };
}
export function agreementFit(piece, shell = PAGE_CONTRACT) {
    const [p, s] = [parseContract(piece), parseContract(shell)];
    if (p === undefined || s === undefined)
        return "piece_older";
    if (p.major !== s.major)
        return p.major < s.major ? "piece_older" : "piece_newer";
    return p.minor <= s.minor ? "ok" : "piece_newer";
}
//# sourceMappingURL=contract.js.map