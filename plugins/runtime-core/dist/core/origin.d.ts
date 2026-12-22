import { type RuntimeRefusal } from "./refusal.js";
export declare const LOOPBACK_NAMES: readonly string[];
export interface DoorPolicy {
    readonly port: number;
    readonly hostname?: string;
    readonly publicHosts?: readonly string[];
    readonly missingOrigin: "always" | "safe-methods";
    readonly where: string;
    readonly foreign?: (origin: string) => readonly [detail: string, remedy: string];
    readonly sameOriginFetch?: boolean;
}
export type DoorHeaders = Readonly<Record<string, string | string[] | undefined>>;
export declare function sentByPage(headers: DoorHeaders): boolean;
export declare function checkDoor(method: string, headers: DoorHeaders, policy: DoorPolicy): RuntimeRefusal | undefined;
