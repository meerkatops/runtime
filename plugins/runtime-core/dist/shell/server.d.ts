import { type IncomingMessage } from "node:http";
import { type PeerLookup } from "./peer.js";
export interface ShellServerOptions {
    readonly port: number;
    readonly nextDir: string;
    readonly log: (line: string) => void;
    readonly firstByteMs?: number;
    readonly lookup?: PeerLookup;
}
export interface RunningShell {
    readonly port: number;
    close(): Promise<void>;
}
export declare function coreNextDir(): string;
export declare function mapRefused(req: Pick<IncomingMessage, "url" | "socket">): boolean;
export declare function startShellServer(options: ShellServerOptions): Promise<RunningShell>;
