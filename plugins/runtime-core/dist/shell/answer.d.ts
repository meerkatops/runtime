import type { ServerResponse } from "node:http";
import { type RuntimeRefusal } from "../core/refusal.js";
export declare function sendJson(res: ServerResponse, status: number, body: unknown, headers?: Readonly<Record<string, string>>): void;
export declare function sendRefusal(res: ServerResponse, refusal: RuntimeRefusal): void;
