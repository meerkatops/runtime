import type { IncomingMessage } from "node:http";
import type { Registry } from "./registry.js";
export interface RegistrationDeps {
    readonly registry: Registry;
    readonly port: number;
    readonly token: () => string;
    readonly core: string;
}
export declare function registerDoor(req: IncomingMessage, deps: RegistrationDeps): Promise<Record<string, unknown>>;
export declare function heartbeatDoor(req: IncomingMessage, deps: RegistrationDeps): Promise<Record<string, unknown>>;
export declare function leaveDoor(req: IncomingMessage, deps: RegistrationDeps): Promise<Record<string, unknown>>;
