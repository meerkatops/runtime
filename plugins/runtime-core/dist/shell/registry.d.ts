import type { ShellManifest } from "./contract.js";
export declare const STALE_AFTER_MS = 3000;
export declare const DROP_AFTER_MS = 8000;
export interface Instance {
    readonly pid: number;
    readonly lastSeenAt: string;
}
export interface PluginEntry {
    readonly plugin: string;
    readonly manifest: ShellManifest;
    readonly root: string;
    readonly status: "live" | "stale";
    readonly instances: readonly Instance[];
}
export interface RegistryOptions {
    readonly now?: () => number;
    readonly uninstalled?: (root: string) => boolean;
    readonly log?: (line: string) => void;
}
export declare class Registry {
    #private;
    constructor(options?: RegistryOptions);
    register(manifest: ShellManifest, pid: number, root: string): PluginEntry;
    heartbeat(plugin: string, pid: number): "live" | "not_registered";
    leave(plugin: string, pid: number): number;
    list(): readonly PluginEntry[];
    live(plugin: string): PluginEntry | undefined;
    owner(path: string): {
        readonly entry: PluginEntry;
        readonly route: string;
    } | undefined;
}
