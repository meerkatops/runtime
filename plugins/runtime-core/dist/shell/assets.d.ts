import type { Registry } from "./registry.js";
export declare function pluginAsset(registry: Registry, rawPath: string): {
    readonly body: Buffer;
    readonly headers: Record<string, string>;
};
