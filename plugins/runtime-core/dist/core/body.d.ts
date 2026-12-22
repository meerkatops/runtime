import type { IncomingMessage } from "node:http";
export declare const DEFAULT_BODY_BYTES: number;
export declare const DEFAULT_BODY_MS = 5000;
export interface BodyOptions {
    readonly maxBytes?: number;
    readonly timeoutMs?: number;
}
export interface JsonBodyOptions extends BodyOptions {
    readonly explain?: (field: string) => readonly [detail: string, remedy: string] | undefined;
}
export declare function readBody(req: IncomingMessage, options?: BodyOptions): Promise<Buffer>;
export declare function readJsonBody<T>(req: IncomingMessage, schema: Readonly<Record<string, unknown>>, options?: JsonBodyOptions): Promise<T>;
