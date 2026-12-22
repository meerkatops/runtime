import type { ShellManifest } from "./contract.js";
export interface RegisterOptions {
    readonly root?: string;
    readonly api?: string;
    readonly port?: number;
}
export interface Registration {
    stop(): Promise<void>;
}
export declare function registerPlugin(manifest: ShellManifest, options?: RegisterOptions): Promise<Registration>;
