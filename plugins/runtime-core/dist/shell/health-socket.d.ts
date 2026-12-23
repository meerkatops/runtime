import { type ShellHealth } from "./health.js";
export declare function healthSocketPath(port: number): string;
export declare function serveHealthSocket(port: number, health: () => ShellHealth, log: (line: string) => void): Promise<() => void>;
export type Heartbeat = {
    readonly kind: "alive";
    readonly health: ShellHealth;
} | {
    readonly kind: "absent";
} | {
    readonly kind: "refused";
} | {
    readonly kind: "silent";
} | {
    readonly kind: "unknown";
    readonly why: string;
};
export declare function askHealthSocket(port: number, limitMs: number): Promise<Heartbeat>;
