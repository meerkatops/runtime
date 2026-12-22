import { type IncomingMessage } from "node:http";
export interface ShellServerOptions {
    readonly port: number;
    readonly nextDir: string;
    readonly log: (line: string) => void;
    readonly firstByteMs?: number;
}
export interface RunningShell {
    readonly port: number;
    close(): Promise<void>;
}
export declare function coreNextDir(): string;
export declare function mapRefused(req: Pick<IncomingMessage, "url" | "socket">): boolean;
export declare function startShellServer(options: ShellServerOptions): Promise<RunningShell>;
