export interface ShellHealth {
    readonly ok: true;
    readonly service: "runtime-shell";
    readonly pid: number;
    readonly core: string;
    readonly contractVersion: string;
    readonly startedAt: string;
}
export type Probe = {
    readonly kind: "shell";
    readonly health: ShellHealth;
} | {
    readonly kind: "none";
} | {
    readonly kind: "stranger";
    readonly said: string;
} | {
    readonly kind: "silent";
};
export declare function probeShell(port: number, timeoutMs: number): Promise<Probe>;
