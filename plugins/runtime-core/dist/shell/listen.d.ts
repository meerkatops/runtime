import type { Server } from "node:http";
export declare function listenLoopback(server: Server, port: number, log: (line: string) => void): Promise<() => Promise<void>>;
