import { refuse } from "../core/refusal.js";
import { agreementFit, PAGE_CONTRACT } from "../shell/contract.js";
const loaded = new Map();
const enc = (s) => encodeURIComponent(s);
export function bundleUrl(ref) {
    return `/plugin-assets/${enc(ref.plugin)}/${ref.bundle.split("/").map(enc).join("/")}?v=${enc(ref.version)}`;
}
export function checkedModule(ref, mod) {
    const m = mod;
    const contract = m.contract;
    if (typeof contract === "string" && agreementFit(contract) !== "ok") {
        throw refuse("contract_mismatch", `${ref.plugin} speaks page agreement ${contract}; this Runtime speaks ${PAGE_CONTRACT}.`, agreementFit(contract) === "piece_older" ? `Update ${ref.plugin} with /plugin update ${ref.plugin}.` : `Update runtime-core so it speaks agreement ${contract}, then restart Runtime.`, 409);
    }
    const pages = m.default?.pages;
    if (typeof pages !== "object" || pages === null) {
        throw refuse("bundle_failed", `${ref.plugin}'s page bundle did not load: its default export has no pages.`, `Rebuild ${ref.plugin}'s page bundle, or reinstall it.`, 500);
    }
    return m.default;
}
export async function loadPageModule(ref) {
    const key = `${ref.plugin}\n${ref.bundle}\n${ref.version}`;
    let pending = loaded.get(key);
    if (pending === undefined) {
        pending = import(bundleUrl(ref)).then((mod) => checkedModule(ref, mod));
        loaded.set(key, pending);
        pending.catch(() => { loaded.delete(key); });
    }
    return pending;
}
//# sourceMappingURL=page-loader.js.map