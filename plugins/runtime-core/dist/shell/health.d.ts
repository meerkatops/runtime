import { type Agent } from "node:http";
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
    readonly unaccepted?: true;
    readonly turnedAway?: true;
} | {
    readonly kind: "silent";
} | {
    readonly kind: "unchecked";
    readonly why: string;
    readonly lost?: true;
};
export declare function shellHealth(of: {
    readonly core: string;
    readonly startedAt: string;
}): ShellHealth;
export declare function asHealth(text: string): ShellHealth | undefined;
export declare function probeShell(port: number, timeoutMs: number, agent?: Agent): Promise<Probe>;
