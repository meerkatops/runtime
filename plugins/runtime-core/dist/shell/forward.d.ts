import { type IncomingMessage, type ServerResponse } from "node:http";
import type { Registry } from "./registry.js";
export interface ForwardDeps {
    readonly registry: Registry;
    readonly port: number;
    readonly token: () => string;
    readonly firstByteMs?: number;
}
export declare function forward(req: IncomingMessage, res: ServerResponse, deps: ForwardDeps): Promise<boolean>;
