import type { Registry } from "./registry.js";
export interface LiveShell {
    readonly registry: Registry;
    readonly port: number;
    readonly core: string;
    readonly pid: number;
    readonly token: () => string;
}
export declare function setLiveShell(shell: LiveShell | undefined): void;
export declare function liveShell(): LiveShell | undefined;
export declare function readAsset(path: string): string | undefined;
export declare function askPiece(plugin: string, path: string): Promise<{
    readonly ok: true;
    readonly body: Record<string, unknown>;
} | {
    readonly ok: false;
    readonly why: string;
}>;
