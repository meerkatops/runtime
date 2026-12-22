import { createRequire } from "node:module";
import { Ajv2020 } from "../core/ajv.js";
import { refuse } from "../core/refusal.js";
const SCHEMA = createRequire(import.meta.url)("./shell-manifest.schema.json");
const validate = new Ajv2020({ strict: false, allErrors: false }).compile(SCHEMA);
const LOOPBACK_API = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{1,5}$/;
function copyBySchema(value, schema) {
    if (Array.isArray(value))
        return Object.freeze(value.map((v) => copyBySchema(v, schema.items ?? {})));
    if (typeof value !== "object" || value === null)
        return value;
    const out = {};
    for (const [key, v] of Object.entries(value)) {
        const fieldSchema = schema.properties?.[key] ?? (typeof schema.additionalProperties === "object" ? schema.additionalProperties : undefined);
        if (fieldSchema !== undefined)
            out[key] = copyBySchema(v, fieldSchema);
    }
    return Object.freeze(out);
}
export function checkManifest(raw) {
    const plugin = typeof raw === "object" && raw !== null && typeof raw["plugin"] === "string" ? String(raw["plugin"]) : "this piece";
    if (!validate(raw)) {
        const first = validate.errors?.[0];
        const params = (first?.params ?? {});
        const named = params.additionalProperty ?? params.missingProperty;
        const extra = named === undefined ? "" : `.${named}`;
        const field = `${first?.instancePath.slice(1).replace(/\//g, ".") ?? ""}${extra}`.replace(/^\./, "") || "manifest";
        throw refuse("bad_manifest", `${plugin}'s manifest ${field} ${first?.message ?? "does not meet the schema"}.`, `Fix ${field} in ${plugin}'s shell-manifest.json; the fields are in shell-manifest.schema.json.`);
    }
    const api = raw["api"];
    if (api !== undefined && !LOOPBACK_API.test(String(api))) {
        throw refuse("api_not_loopback", `${plugin}'s api origin ${String(api)} is not on this machine.`, "Set api to an http://127.0.0.1:<port> origin, or leave it out.");
    }
    return copyBySchema(raw, SCHEMA);
}
//# sourceMappingURL=manifest-check.js.map