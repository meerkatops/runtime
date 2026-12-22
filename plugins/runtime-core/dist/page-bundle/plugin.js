import { SHARED_GLOBAL, SHARED_MODULES } from "./shared.js";
const NAMESPACE = "runtime-shared";
const escaped = (spec) => spec.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const SHARED = new RegExp(`^(${SHARED_MODULES.map(escaped).join("|")})$`);
export function runtimePageBundle() {
    return {
        name: "runtime-page-bundle",
        setup(build) {
            build.onResolve({ filter: SHARED }, (args) => ({ path: args.path, namespace: NAMESPACE }));
            build.onResolve({ filter: /^react-dom\// }, (args) => ({
                errors: [{ text: `${args.path} is not one of the modules Runtime's page provides; a page bundle may import ${SHARED_MODULES.filter((m) => m.startsWith("react-dom")).join(" or ")} only.` }],
            }));
            build.onLoad({ filter: /.*/, namespace: NAMESPACE }, (args) => ({
                contents: `module.exports = globalThis[${JSON.stringify(SHARED_GLOBAL)}][${JSON.stringify(args.path)}];`,
                loader: "js",
            }));
        },
    };
}
//# sourceMappingURL=plugin.js.map