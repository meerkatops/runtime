import type { IncomingMessage, ServerResponse } from "node:http";
import type { Registry } from "./registry.js";
export interface DoorDeps {
    readonly registry: Registry;
    readonly port: number;
    readonly token: () => string;
    readonly startedAt: string;
    readonly core: string;
}
export declare function shellDoors(req: IncomingMessage, res: ServerResponse, deps: DoorDeps): Promise<boolean>;
