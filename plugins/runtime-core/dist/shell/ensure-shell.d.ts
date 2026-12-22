export interface EnsureResult {
    readonly action: "found" | "started" | "waited" | "replaced";
    readonly shellPid: number;
    readonly core: string;
    readonly contractVersion: string;
}
export declare function replacesShell(running: string, mine: string, root: string, own: string, fromRecord: boolean): boolean;
export declare function ensureShell(options?: {
    readonly port?: number;
}): Promise<EnsureResult>;
